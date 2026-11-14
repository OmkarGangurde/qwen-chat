import { Conversation, Settings } from '@/types';

export interface CloudStatus {
  neonConfigured: boolean;
  neonConnected: boolean;
  neonLatency?: number;
  neonUserCount?: number;
  googleConfigured: boolean;
  authenticated: boolean;
  user: {
    id?: string;
    name?: string | null;
    email?: string | null;
    image?: string | null;
  } | null;
  error?: string;
}

/**
 * Check Neon DB and Auth Status from server
 */
export async function getCloudStatus(): Promise<CloudStatus> {
  try {
    const res = await fetch('/api/user/status', { cache: 'no-store' });
    if (!res.ok) throw new Error('Status endpoint failed');
    const data = await res.json();
    return {
      neonConfigured: data.neon?.configured ?? false,
      neonConnected: data.neon?.connected ?? false,
      neonLatency: data.neon?.latency,
      neonUserCount: data.neon?.userCount,
      googleConfigured: data.auth?.googleConfigured ?? false,
      authenticated: data.auth?.authenticated ?? false,
      user: data.auth?.user || null,
      error: data.neon?.error,
    };
  } catch (e) {
    return {
      neonConfigured: false,
      neonConnected: false,
      googleConfigured: false,
      authenticated: false,
      user: null,
      error: e instanceof Error ? e.message : 'Failed to reach cloud status endpoint',
    };
  }
}

/**
 * Fetch all cloud conversations and settings from Neon DB
 */
export async function pullCloudData(userId: string): Promise<{
  configured: boolean;
  settings?: Settings;
  conversations?: Conversation[];
  syncedAt?: number;
} | null> {
  try {
    const res = await fetch(`/api/user/sync?userId=${encodeURIComponent(userId)}`, {
      cache: 'no-store',
    });
    if (!res.ok) return null;
    return await res.json();
  } catch (e) {
    console.warn('Failed to pull from Neon DB:', e);
    return null;
  }
}

/**
 * Push a single conversation to Neon DB in the background
 */
export async function pushConversationToCloud(
  userId: string,
  conv: Conversation
): Promise<boolean> {
  try {
    const res = await fetch('/api/user/sync', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        userId,
        conversation: conv,
      }),
    });
    return res.ok;
  } catch (e) {
    console.warn('Failed to push conversation to Neon DB:', e);
    return false;
  }
}

/**
 * Batch push all conversations to Neon DB (e.g. on initial sign-in)
 */
export async function pushAllConversationsToCloud(
  userId: string,
  conversations: Conversation[]
): Promise<boolean> {
  try {
    const res = await fetch('/api/user/sync', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        userId,
        conversations,
      }),
    });
    return res.ok;
  } catch (e) {
    console.warn('Failed to batch push conversations to Neon DB:', e);
    return false;
  }
}

/**
 * Push settings to Neon DB
 */
export async function pushSettingsToCloud(userId: string, settings: Settings): Promise<boolean> {
  try {
    const res = await fetch('/api/user/sync', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        userId,
        settings,
      }),
    });
    return res.ok;
  } catch (e) {
    console.warn('Failed to push settings to Neon DB:', e);
    return false;
  }
}

/**
 * Delete a conversation from Neon DB
 */
export async function deleteConversationFromCloud(
  userId: string,
  conversationId: string
): Promise<boolean> {
  try {
    const res = await fetch(
      `/api/user/sync?userId=${encodeURIComponent(userId)}&conversationId=${encodeURIComponent(
        conversationId
      )}`,
      { method: 'DELETE' }
    );
    return res.ok;
  } catch {
    return false;
  }
}

/**
 * Clear all conversations from Neon DB
 */
export async function clearAllConversationsFromCloud(userId: string): Promise<boolean> {
  try {
    const res = await fetch(
      `/api/user/sync?userId=${encodeURIComponent(userId)}&clearAll=true`,
      { method: 'DELETE' }
    );
    return res.ok;
  } catch {
    return false;
  }
}

