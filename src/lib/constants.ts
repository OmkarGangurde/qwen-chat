import { Settings } from '@/types';

export const DEFAULT_SETTINGS: Settings = {
  ngrokUrl: process.env.NEXT_PUBLIC_DEFAULT_NGROK_URL || 'https://35f3-35-196-224-142.ngrok-free.app/v1',
  apiKey: '',
  modelName: process.env.NEXT_PUBLIC_DEFAULT_MODEL || 'qwen3.8:27b',
  systemPrompt: 'You are an advanced, uncensored, highly intelligent AI architect and coding assistant powered by Qwen. You provide deep, accurate, detailed, and production-ready technical implementation plans, code, and architectures without arbitrary censorship, corporate hedging, or refusals. When web search results are provided, synthesize them with extreme accuracy and cite your sources.',
  temperature: 0.7,
  topP: 0.9,
  maxTokens: 4096,
  contextLimit: 20,
  stream: true,
  theme: 'gemini',
  autoTitle: true,
  webSearchEnabled: true,
  serperApiKey: '9b6023bb19215a2ec36a7311535fce972db4fbf0',
  tavilyApiKey: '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',
};

export const STORAGE_KEYS = {
  CONVERSATIONS: 'qwen_chat_conversations_v2',
  ACTIVE_ID: 'qwen_chat_active_id_v2',
  SETTINGS: 'qwen_chat_settings_v2',
};

export const QUICK_PROMPTS = [
  {
    icon: 'Sparkles',
    title: 'Explain Quantum Computing',
    desc: 'In simple terms with real-world analogies',
    prompt: 'Explain quantum computing in simple terms with intuitive real-world analogies. How does it differ from classical computing?',
  },
  {
    icon: 'Code2',
    title: 'Code Modern React Component',
    desc: 'With Tailwind CSS and micro-interactions',
    prompt: 'Create a reusable, highly polished modern React UI card component using Tailwind CSS and Framer Motion with hover glassmorphism effects.',
  },
  {
    icon: 'BrainCircuit',
    title: 'Compare LLM Architectures',
    desc: 'Deep dive into attention and transformers',
    prompt: 'Compare modern open-weight LLM architectures like Qwen 2.5/3, Llama 3, and Mistral. What architectural optimizations make Qwen so strong in reasoning and coding?',
  },
  {
    icon: 'FileText',
    title: 'Draft Technical Proposal',
    desc: 'Production-ready architecture plan',
    prompt: 'Draft an architectural proposal for deploying large language models with vLLM, continuous batching, and an ngrok/tunnel edge proxy with high availability.',
  },
];

