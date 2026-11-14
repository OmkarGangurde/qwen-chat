import { type ClassValue, clsx } from 'clsx';
import { twMerge } from 'tailwind-merge';
import { Message, Settings } from '@/types';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function generateId(): string {
  return 'msg_' + Math.random().toString(36).substring(2, 9) + Date.now().toString(36);
}

export function formatTime(timestamp: number): string {
  const d = new Date(timestamp);
  return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

export function formatRelativeDate(timestamp: number): string {
  const date = new Date(timestamp);
  const now = new Date();
  const diffDays = Math.floor((now.getTime() - date.getTime()) / (1000 * 60 * 60 * 24));

  if (diffDays === 0) return 'Today';
  if (diffDays === 1) return 'Yesterday';
  if (diffDays < 7) return 'Previous 7 Days';
  if (diffDays < 30) return 'Previous 30 Days';
  return date.toLocaleDateString([], { month: 'short', day: 'numeric', year: 'numeric' });
}

export function estimateTokens(text: string): number {
  if (!text) return 0;
  // Approximation: ~3.8 - 4 characters per token
  return Math.ceil(text.length / 3.8);
}

/**
 * Builds the array of messages to send to the LLM.
 * Inserts the system prompt first, then recent conversation messages
 * up to contextLimit, optional real-time search context, and the new user message.
 */
export function prepareContextMessages(
  history: Message[],
  newMessage: string,
  settings: Settings,
  searchContext?: string
): Array<{ role: string; content: string }> {
  const result: Array<{ role: string; content: string }> = [];

  // 1. Add system prompt if present
  if (settings.systemPrompt && settings.systemPrompt.trim()) {
    result.push({
      role: 'system',
      content: settings.systemPrompt.trim(),
    });
  }

  // 2. Select recent history based on contextLimit (0 = unlimited)
  let pastMessages = history.filter((m) => !m.error && m.content.trim() !== '');
  if (settings.contextLimit && settings.contextLimit > 0) {
    pastMessages = pastMessages.slice(-settings.contextLimit);
  }

  // 3. Append history
  for (const msg of pastMessages) {
    result.push({
      role: msg.role,
      content: msg.content,
    });
  }

  // 4. Grounding context embedded directly into the user message (Standard RAG architecture)
  // Placing search context inside the user turn ensures 100% compliance with Ollama, ChatML, and Qwen chat templates.
  let finalUserContent = newMessage;
  if (searchContext && searchContext.trim()) {
    finalUserContent = `${newMessage}\n\n---\n[REAL-TIME LIVE WEB SEARCH DATA]\n${searchContext.trim()}\n---\n(Instructions: Use the above live web search data to answer thoroughly with technical accuracy, syntax, and direct source citations).`;
  }

  result.push({
    role: 'user',
    content: finalUserContent,
  });

  return result;
}
