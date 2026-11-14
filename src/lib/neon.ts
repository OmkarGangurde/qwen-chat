import { neon } from '@neondatabase/serverless';
import { Conversation, Message, Settings } from '@/types';
import { DEFAULT_SETTINGS } from './constants';

export function getDatabaseUrl(): string | undefined {
  return (
    process.env.DATABASE_URL ||
    process.env.POSTGRES_URL ||
    process.env.POSTGRES_PRISMA_URL ||
    process.env.POSTGRES_URL_NON_POOLING
  );
}

export function isNeonConfigured(): boolean {
  return Boolean(getDatabaseUrl());
}

/**
 * Executes a parameterized SQL query against Neon Postgres using serverless HTTP client.
 */
export async function queryNeon<T = any>(text: string, params: any[] = []): Promise<T[]> {
  const dbUrl = getDatabaseUrl();
  if (!dbUrl) {
    return [];
  }
  const sql = neon(dbUrl);
  return (await sql.query(text, params)) as T[];
}

/**
 * Initializes database tables if they do not exist.
 */
export async function initNeonSchema(): Promise<boolean> {
  const dbUrl = getDatabaseUrl();
  if (!dbUrl) return false;

  const sql = neon(dbUrl);

  try {
    // 1. Users Table
    await sql`
      CREATE TABLE IF NOT EXISTS users (
        id VARCHAR(255) PRIMARY KEY,
        email VARCHAR(255) UNIQUE NOT NULL,
        name VARCHAR(255),
        image TEXT,
        created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
        updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
      );
    `;

    // 2. User Settings Table
    await sql`
      CREATE TABLE IF NOT EXISTS user_settings (
        user_id VARCHAR(255) PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
        ngrok_url TEXT,
        model_name VARCHAR(255),
        system_prompt TEXT,
        temperature FLOAT,
        top_p FLOAT,
        max_tokens INT,
        context_limit INT,
        stream BOOLEAN,
        web_search_enabled BOOLEAN,
        serper_api_key TEXT,
        tavily_api_key TEXT,
        google_api_key TEXT,
        google_cx TEXT,
        updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
      );
    `;

    // 3. Conversations Table
    await sql`
      CREATE TABLE IF NOT EXISTS conversations (
        id VARCHAR(255) PRIMARY KEY,
        user_id VARCHAR(255) REFERENCES users(id) ON DELETE CASCADE,
        title TEXT NOT NULL,
        pinned BOOLEAN DEFAULT FALSE,
        created_at BIGINT NOT NULL,
        updated_at BIGINT NOT NULL
      );
    `;

    // 4. Messages Table
    await sql`
      CREATE TABLE IF NOT EXISTS messages (
        id VARCHAR(255) PRIMARY KEY,
        conversation_id VARCHAR(255) REFERENCES conversations(id) ON DELETE CASCADE,
        role VARCHAR(50) NOT NULL,
        content TEXT NOT NULL,
        sources JSONB,
        model_used VARCHAR(255),
        timestamp BIGINT NOT NULL
      );
    `;

    // Indexes for high performance queries
    await sql`
      CREATE INDEX IF NOT EXISTS idx_conversations_user ON conversations(user_id);
    `;
    await sql`
      CREATE INDEX IF NOT EXISTS idx_messages_conv ON messages(conversation_id);
    `;

    return true;
  } catch (error) {
    console.error('Failed to initialize Neon schema:', error);
    return false;
  }
}

/**
 * Test Neon DB connection and return latency + status
 */
export async function testNeonConnection(): Promise<{
  connected: boolean;
  latency?: number;
  userCount?: number;
  error?: string;
}> {
  const dbUrl = getDatabaseUrl();
  if (!dbUrl) {
    return {
      connected: false,
      error: 'DATABASE_URL or POSTGRES_URL environment variable is not configured.',
    };
  }

  const start = performance.now();
  try {
    await initNeonSchema();
    const rows = await queryNeon<{ count: string }>('SELECT COUNT(*) as count FROM users');
    const latency = Math.round(performance.now() - start);
    return {
      connected: true,
      latency,
      userCount: parseInt(rows[0]?.count || '0', 10),
    };
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Unknown Neon connection error';
    return {
      connected: false,
      error: msg,
    };
  }
}

/**
 * Upsert user profile
 */
export async function upsertUser(user: {
  id: string;
  email: string;
  name?: string | null;
  image?: string | null;
}) {
  if (!isNeonConfigured()) return;
  await initNeonSchema();
  await queryNeon(
    `INSERT INTO users (id, email, name, image, updated_at)
     VALUES ($1, $2, $3, $4, NOW())
     ON CONFLICT (email) DO UPDATE
     SET name = COALESCE(EXCLUDED.name, users.name),
         image = COALESCE(EXCLUDED.image, users.image),
         updated_at = NOW()`,
    [user.id, user.email, user.name || null, user.image || null]
  );
}

/**
 * Get user settings from Neon DB
 */
export async function getUserSettings(userId: string): Promise<Settings | null> {
  if (!isNeonConfigured()) return null;
  try {
    const rows = await queryNeon<any>(
      `SELECT * FROM user_settings WHERE user_id = $1 LIMIT 1`,
      [userId]
    );
    if (!rows || rows.length === 0) return null;

    const row = rows[0];
    return {
      ...DEFAULT_SETTINGS,
      ngrokUrl: row.ngrok_url || DEFAULT_SETTINGS.ngrokUrl,
      modelName: row.model_name || DEFAULT_SETTINGS.modelName,
      systemPrompt: row.system_prompt || DEFAULT_SETTINGS.systemPrompt,
      temperature: row.temperature ?? DEFAULT_SETTINGS.temperature,
      topP: row.top_p ?? DEFAULT_SETTINGS.topP,
      maxTokens: row.max_tokens ?? DEFAULT_SETTINGS.maxTokens,
      contextLimit: row.context_limit ?? DEFAULT_SETTINGS.contextLimit,
      stream: row.stream ?? DEFAULT_SETTINGS.stream,
      webSearchEnabled: row.web_search_enabled ?? DEFAULT_SETTINGS.webSearchEnabled,
      serperApiKey: row.serper_api_key || undefined,
      tavilyApiKey: row.tavily_api_key || undefined,
      googleApiKey: row.google_api_key || undefined,
      googleCx: row.google_cx || undefined,
    };
  } catch (e) {
    console.error('Failed to get user settings from Neon:', e);
    return null;
  }
}

/**
 * Save user settings to Neon DB
 */
export async function saveUserSettings(userId: string, settings: Settings): Promise<boolean> {
  if (!isNeonConfigured()) return false;
  try {
    await initNeonSchema();
    await queryNeon(
      `INSERT INTO user_settings (
        user_id, ngrok_url, model_name, system_prompt,
        temperature, top_p, max_tokens, context_limit,
        stream, web_search_enabled, serper_api_key,
        tavily_api_key, google_api_key, google_cx, updated_at
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, NOW())
      ON CONFLICT (user_id) DO UPDATE SET
        ngrok_url = EXCLUDED.ngrok_url,
        model_name = EXCLUDED.model_name,
        system_prompt = EXCLUDED.system_prompt,
        temperature = EXCLUDED.temperature,
        top_p = EXCLUDED.top_p,
        max_tokens = EXCLUDED.max_tokens,
        context_limit = EXCLUDED.context_limit,
        stream = EXCLUDED.stream,
        web_search_enabled = EXCLUDED.web_search_enabled,
        serper_api_key = EXCLUDED.serper_api_key,
        tavily_api_key = EXCLUDED.tavily_api_key,
        google_api_key = EXCLUDED.google_api_key,
        google_cx = EXCLUDED.google_cx,
        updated_at = NOW()`,
      [
        userId,
        settings.ngrokUrl || '',
        settings.modelName || '',
        settings.systemPrompt || '',
        settings.temperature ?? 0.7,
        settings.topP ?? 0.9,
        settings.maxTokens ?? 4096,
        settings.contextLimit ?? 0,
        settings.stream ?? true,
        settings.webSearchEnabled ?? true,
        settings.serperApiKey || null,
        settings.tavilyApiKey || null,
        settings.googleApiKey || null,
        settings.googleCx || null,
      ]
    );
    return true;
  } catch (e) {
    console.error('Failed to save user settings to Neon:', e);
    return false;
  }
}

/**
 * Get all conversations with their messages for a specific user from Neon DB
 */
export async function getUserConversations(userId: string): Promise<Conversation[]> {
  if (!isNeonConfigured()) return [];
  try {
    const convRows = await queryNeon<any>(
      `SELECT id, title, pinned, created_at, updated_at
       FROM conversations
       WHERE user_id = $1
       ORDER BY updated_at DESC`,
      [userId]
    );

    if (!convRows || convRows.length === 0) return [];

    const convIds = convRows.map((c) => c.id);
    const msgRows = await queryNeon<any>(
      `SELECT id, conversation_id, role, content, sources, model_used, timestamp
       FROM messages
       WHERE conversation_id = ANY($1::text[])
       ORDER BY timestamp ASC`,
      [convIds]
    );

    const messagesByConv: Record<string, Message[]> = {};
    for (const msg of msgRows) {
      if (!messagesByConv[msg.conversation_id]) {
        messagesByConv[msg.conversation_id] = [];
      }
      messagesByConv[msg.conversation_id].push({
        id: msg.id,
        role: msg.role,
        content: msg.content,
        timestamp: Number(msg.timestamp),
        modelUsed: msg.model_used || undefined,
        sources: msg.sources || undefined,
      });
    }

    return convRows.map((c) => ({
      id: c.id,
      title: c.title,
      pinned: Boolean(c.pinned),
      createdAt: Number(c.created_at),
      updatedAt: Number(c.updated_at),
      messages: messagesByConv[c.id] || [],
    }));
  } catch (e) {
    console.error('Failed to fetch user conversations from Neon:', e);
    return [];
  }
}

/**
 * Sync / Save conversation and its messages to Neon DB
 */
export async function syncConversationToNeon(userId: string, conv: Conversation): Promise<boolean> {
  if (!isNeonConfigured()) return false;
  try {
    await initNeonSchema();
    // 1. Upsert conversation
    await queryNeon(
      `INSERT INTO conversations (id, user_id, title, pinned, created_at, updated_at)
       VALUES ($1, $2, $3, $4, $5, $6)
       ON CONFLICT (id) DO UPDATE SET
         title = EXCLUDED.title,
         pinned = EXCLUDED.pinned,
         updated_at = EXCLUDED.updated_at`,
      [conv.id, userId, conv.title, conv.pinned || false, conv.createdAt, conv.updatedAt]
    );

    // 2. Upsert messages
    for (const msg of conv.messages) {
      await queryNeon(
        `INSERT INTO messages (id, conversation_id, role, content, sources, model_used, timestamp)
         VALUES ($1, $2, $3, $4, $5, $6, $7)
         ON CONFLICT (id) DO UPDATE SET
           content = EXCLUDED.content,
           sources = EXCLUDED.sources,
           model_used = EXCLUDED.model_used`,
        [
          msg.id,
          conv.id,
          msg.role,
          msg.content,
          msg.sources ? JSON.stringify(msg.sources) : null,
          msg.modelUsed || null,
          msg.timestamp,
        ]
      );
    }
    return true;
  } catch (e) {
    console.error('Failed to sync conversation to Neon:', e);
    return false;
  }
}

/**
 * Delete a conversation from Neon DB
 */
export async function deleteConversationFromNeon(convId: string, userId: string): Promise<boolean> {
  if (!isNeonConfigured()) return false;
  try {
    await queryNeon(
      `DELETE FROM conversations WHERE id = $1 AND user_id = $2`,
      [convId, userId]
    );
    return true;
  } catch (e) {
    console.error('Failed to delete conversation from Neon:', e);
    return false;
  }
}

/**
 * Clear all conversations for a user from Neon DB
 */
export async function clearAllUserConversations(userId: string): Promise<boolean> {
  if (!isNeonConfigured()) return false;
  try {
    await queryNeon(
      `DELETE FROM conversations WHERE user_id = $1`,
      [userId]
    );
    return true;
  } catch (e) {
    console.error('Failed to clear user conversations from Neon:', e);
    return false;
  }
}
