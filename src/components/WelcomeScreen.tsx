'use client';

import React from 'react';
import { Cpu, ArrowUpRight, Cloud, ShieldCheck, Sparkles } from 'lucide-react';
import { ConnectionStatus, Settings } from '@/types';

interface WelcomeScreenProps {
  onSelectPrompt: (prompt: string) => void;
  connectionStatus: ConnectionStatus;
  settings: Settings;
  onOpenSettings: (tab?: 'account' | 'tunnel' | 'search' | 'parameters' | 'prompt' | 'data') => void;
  userName?: string | null;
  userImage?: string | null;
  neonConnected?: boolean;
}

const MINIMAL_SUGGESTIONS = [
  'Create a detailed production deployment plan for a Next.js + Neon + Vercel stack',
  'Explain Qwen 3.8 27B architecture vs Llama 3 70B with performance benchmarks',
  'Write a TypeScript function to debounce API calls with leading and trailing options',
  'Search the latest 2026 AI benchmarks and provide a comparative analysis',
];

export const WelcomeScreen: React.FC<WelcomeScreenProps> = ({
  onSelectPrompt,
  connectionStatus,
  settings,
  onOpenSettings,
  userName = 'Omkar',
  userImage,
  neonConnected = false,
}) => {
  // Get friendly time-based greeting
  const getGreeting = () => {
    const hour = new Date().getHours();
    if (hour < 12) return 'Good morning';
    if (hour < 17) return 'Good afternoon';
    return 'Good evening';
  };

  const displayName = userName ? userName.split(' ')[0] : 'Omkar';

  return (
    <div className="max-w-xl mx-auto px-4 py-10 sm:py-14 flex flex-col items-center text-center select-none animate-fade-in">
      {/* Apple Intelligence Style Profile / Icon */}
      <div className="flex items-center gap-2 mb-4">
        {userImage ? (
          <img
            src={userImage}
            alt={displayName}
            className="w-11 h-11 rounded-2xl border border-white/10 shadow-sm object-cover"
          />
        ) : (
          <div className="w-11 h-11 rounded-2xl bg-zinc-900 border border-white/[0.08] flex items-center justify-center text-zinc-300 shadow-sm relative">
            <Cpu className="w-5 h-5 text-[#0a84ff]" />
            {neonConnected && (
              <span
                className="absolute -top-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-[#30d158] border-2 border-black"
                title="Neon Cloud Synced"
              />
            )}
          </div>
        )}
      </div>

      {/* Personalized Apple Typography Greeting */}
      <h1 className="text-xl sm:text-2xl font-semibold text-zinc-100 tracking-tight mb-1">
        {getGreeting()}, <span className="text-[#0a84ff]">{displayName}</span>
      </h1>
      <p className="text-[12.5px] text-zinc-400 mb-5 flex items-center justify-center gap-2 flex-wrap">
        <span>Powered by {settings.modelName}</span>
        <span className="text-zinc-600">•</span>
        <span className="inline-flex items-center gap-1 text-[11.5px] text-zinc-400">
          <Cloud className="w-3 h-3 text-[#0a84ff]" />
          {neonConnected ? 'Neon Serverless Synced' : 'IndexedDB Local Cache'}
        </span>
      </p>

      {/* Minimal Suggestion Chips */}
      <div className="w-full flex flex-col gap-1.5 text-left mb-6">
        {MINIMAL_SUGGESTIONS.map((promptText, idx) => (
          <button
            key={idx}
            onClick={() => onSelectPrompt(promptText)}
            className="flex items-center justify-between px-3.5 py-2.5 rounded-xl bg-[#1c1c1e]/60 hover:bg-[#1c1c1e] border border-white/[0.04] hover:border-white/[0.1] text-[12px] text-zinc-300 hover:text-white transition-all group"
          >
            <span className="truncate">{promptText}</span>
            <ArrowUpRight className="w-3.5 h-3.5 text-zinc-500 group-hover:text-zinc-300 flex-shrink-0 ml-2" />
          </button>
        ))}
      </div>

      {/* Status Badges */}
      <div className="flex items-center gap-2 flex-wrap justify-center">
        <button
          onClick={() => onOpenSettings('tunnel')}
          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white/[0.03] hover:bg-white/[0.06] text-[11px] text-zinc-400 hover:text-zinc-200 transition-colors"
        >
          <span
            className={`w-1.5 h-1.5 rounded-full ${
              connectionStatus === 'connected'
                ? 'bg-[#30d158]'
                : connectionStatus === 'checking'
                ? 'bg-[#ffd60a]'
                : 'bg-[#ff453a]'
            }`}
          />
          <span>
            {connectionStatus === 'connected'
              ? 'Kaggle Tunnel Online'
              : 'Tunnel Offline — Configure'}
          </span>
        </button>

        <button
          onClick={() => onOpenSettings('account')}
          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white/[0.03] hover:bg-white/[0.06] text-[11px] text-zinc-400 hover:text-zinc-200 transition-colors"
        >
          <span
            className={`w-1.5 h-1.5 rounded-full ${
              neonConnected ? 'bg-[#30d158]' : 'bg-[#ffd60a]'
            }`}
          />
          <span>{neonConnected ? 'Neon DB Active' : 'Account & Sync'}</span>
        </button>
      </div>
    </div>
  );
};
