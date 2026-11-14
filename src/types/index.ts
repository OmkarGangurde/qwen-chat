export type Role = 'user' | 'assistant' | 'system';

export interface Message {
  id: string;
  role: Role;
  content: string;
  timestamp: number;
  isStreaming?: boolean;
  error?: boolean;
  modelUsed?: string;
  sources?: Array<{ title: string; url: string }>;
}

export interface Conversation {
  id: string;
  title: string;
  createdAt: number;
  updatedAt: number;
  messages: Message[];
  pinned?: boolean;
}

export interface Settings {
  ngrokUrl: string;
  apiKey: string;
  modelName: string;
  systemPrompt: string;
  temperature: number;
  topP: number;
  maxTokens: number;
  contextLimit: number; // 0 = unlimited, otherwise number of recent messages
  stream: boolean;
  theme: 'dark' | 'light' | 'gemini';
  autoTitle: boolean;
  webSearchEnabled: boolean;
  tavilyApiKey?: string;
  serperApiKey?: string;
  googleApiKey?: string;
  googleCx?: string;
}

export type ConnectionStatus = 'idle' | 'checking' | 'connected' | 'error';

export interface HealthResponse {
  status: 'ok' | 'error';
  models?: string[];
  latency?: number;
  error?: string;
  resolvedUrl?: string;
}

