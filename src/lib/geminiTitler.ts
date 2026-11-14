/**
 * Gemini-style Intelligent Intent Router & Title Generator
 */

/**
 * Determines whether a query requires live web search grounding.
 * Prevents unnecessary searches for greetings, casual chat, and generic coding questions.
 */
export function shouldPerformWebSearch(query: string): boolean {
  if (!query || typeof query !== 'string') return false;
  const clean = query.trim().toLowerCase();

  // 1. Casual greetings & pleasantries -> NEVER search
  const greetings = [
    'hi',
    'hello',
    'hey',
    'sup',
    'yo',
    'good morning',
    'good afternoon',
    'good evening',
    'how are you',
    "what's up",
    'what is up',
    'who are you',
    'what can you do',
    'test',
    'ping',
    'ok',
    'okay',
    'cool',
    'thanks',
    'thank you',
    'bye',
    'goodbye',
    'help',
    'who created you',
    'tell me a joke',
  ];

  if (greetings.includes(clean) || clean.length <= 3) {
    return false;
  }

  // Short casual phrases (under 12 chars) that don't ask for live facts
  if (clean.length < 12 && !clean.includes('search') && !clean.includes('who') && !clean.includes('price')) {
    return false;
  }

  // 2. Explicit search requests -> ALWAYS search
  const explicitKeywords = [
    'search',
    'look up',
    'google',
    'find out',
    'browse',
    'check online',
    'latest',
    'recent',
    'today',
    'yesterday',
    'current',
    'news',
    'price',
    '2025',
    '2026',
    'release date',
    'changelog',
    'who won',
    'weather',
    'stock',
    'market',
    'documentation for',
    'docs for',
    'new features in',
    'version of',
  ];

  for (const kw of explicitKeywords) {
    if (clean.includes(kw)) return true;
  }

  // 3. Technical architecture / implementation plans with external tool dependencies
  const technicalTriggers = [
    'architecture',
    'implementation plan',
    'deploy to vercel',
    'neon postgres',
    'qwen 3.8',
    'benchmark',
  ];

  for (const trigger of technicalTriggers) {
    if (clean.includes(trigger)) return true;
  }

  // 4. Default for general open-ended questions: allow model to answer directly without search delay
  return false;
}

/**
 * Generates a clean, concise, 3-to-5 word Gemini-style conversation title.
 */
export function generateGeminiTitle(prompt: string): string {
  if (!prompt || typeof prompt !== 'string') return 'New Chat';
  const clean = prompt.trim();
  const lower = clean.toLowerCase();

  // If casual greeting, don't rename yet
  const greetings = ['hi', 'hello', 'hey', 'sup', 'yo', 'good morning', 'test', 'ping'];
  if (greetings.includes(lower) || clean.length <= 4) {
    return 'New Chat';
  }

  // Strip conversational filler prefixes
  let stripped = clean
    .replace(/^(can you|could you|please|i want to|i need to|how to|how do i|tell me about|explain to me|explain|what is|what are|write a|create a|give me a|help me with)\s+/i, '')
    .trim();

  if (!stripped) {
    stripped = clean;
  }

  // Take first 5-6 words
  const words = stripped.split(/\s+/).slice(0, 5);
  const title = words
    .map((w) => {
      // Keep acronyms like API, Next.js, AI, DB, DOCX capitalized
      if (/^[A-Z0-9\.\-]+$/.test(w)) return w;
      return w.charAt(0).toUpperCase() + w.slice(1).toLowerCase();
    })
    .join(' ');

  // Clean punctuation
  const finalTitle = title.replace(/[^\w\s\.\-]/g, '').trim();
  return finalTitle.length > 36 ? finalTitle.slice(0, 36) + '...' : finalTitle || 'New Conversation';
}

