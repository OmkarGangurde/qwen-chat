'use client';

import React, { useState, useRef, useEffect } from 'react';
import {
  ArrowUp,
  Square,
  Mic,
  MicOff,
  Sliders,
  Globe,
  FileText,
} from 'lucide-react';
import { estimateTokens } from '@/lib/utils';
import { Settings } from '@/types';

interface ChatInputProps {
  onSendMessage: (content: string) => void;
  onStopStreaming: () => void;
  isStreaming: boolean;
  disabled?: boolean;
  settings: Settings;
  onOpenSettings: () => void;
  contextMessageCount: number;
  onToggleWebSearch: () => void;
}

export const ChatInput: React.FC<ChatInputProps> = ({
  onSendMessage,
  onStopStreaming,
  isStreaming,
  disabled,
  settings,
  onOpenSettings,
  contextMessageCount,
  onToggleWebSearch,
}) => {
  const [input, setInput] = useState('');
  const [isListening, setIsListening] = useState(false);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto';
      const scrollHeight = textareaRef.current.scrollHeight;
      textareaRef.current.style.height = `${Math.min(scrollHeight, 180)}px`;
    }
  }, [input]);

  const handleSubmit = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!input.trim()) {
      textareaRef.current?.focus();
      return;
    }
    if (isStreaming || disabled) return;
    onSendMessage(input.trim());
    setInput('');
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto';
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSubmit();
    }
  };

  const [micError, setMicError] = useState<string | null>(null);

  const toggleSpeechRecognition = () => {
    setMicError(null);
    const SpeechRecognition =
      (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;

    if (!SpeechRecognition) {
      setMicError('Speech recognition is not supported in this browser.');
      setTimeout(() => setMicError(null), 3500);
      return;
    }

    if (isListening) {
      setIsListening(false);
      return;
    }

    try {
      const recognition = new SpeechRecognition();
      recognition.continuous = false;
      recognition.interimResults = false;
      recognition.lang = 'en-US';

      recognition.onstart = () => setIsListening(true);
      recognition.onend = () => setIsListening(false);
      recognition.onerror = (err: any) => {
        setIsListening(false);
        setMicError('Microphone access denied or error occurred.');
        setTimeout(() => setMicError(null), 3500);
      };

      recognition.onresult = (event: any) => {
        const transcript = event.results[0][0].transcript;
        setInput((prev) => (prev ? prev + ' ' + transcript : transcript));
      };

      recognition.start();
    } catch {
      setIsListening(false);
    }
  };

  const tokenCount = estimateTokens(input);

  return (
    <div className="w-full max-w-3xl mx-auto px-4 pb-4 pt-1">
      {/* iOS Style Floating Input Container */}
      <div className="relative rounded-[22px] bg-[#1c1c1e] border border-white/[0.08] focus-within:border-white/20 transition-all shadow-lg shadow-black/40">
        <div className="flex items-end px-3 py-2 gap-2">
          {/* Web Search Toggle (Gemini-style online search) */}
          <button
            type="button"
            onClick={onToggleWebSearch}
            className={`flex items-center gap-1 px-2 py-1 rounded-full text-[11px] font-medium transition-all ${
              settings.webSearchEnabled
                ? 'bg-[#0a84ff]/20 text-[#0a84ff] border border-[#0a84ff]/30'
                : 'text-zinc-500 hover:text-zinc-300 hover:bg-white/5'
            }`}
            title={settings.webSearchEnabled ? 'Live Web Search: Active' : 'Live Web Search: Disabled'}
          >
            <Globe className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Search</span>
          </button>

          {/* Implementation Plan Shortcut */}
          <button
            type="button"
            onClick={() => {
              setInput((prev) =>
                prev ? prev : 'Create a comprehensive, production-grade technical implementation plan for: '
              );
              textareaRef.current?.focus();
            }}
            className="hidden sm:flex items-center gap-1 px-2 py-1 rounded-full text-[11px] font-medium text-zinc-500 hover:text-zinc-300 hover:bg-white/5 transition-colors"
            title="Insert Implementation Plan prompt template"
          >
            <FileText className="w-3.5 h-3.5 text-emerald-400" />
            <span>Plan</span>
          </button>

          {/* Voice Input */}
          <button
            type="button"
            onClick={toggleSpeechRecognition}
            className={`p-1.5 rounded-full transition-colors ${
              isListening
                ? 'bg-[#ff453a]/20 text-[#ff453a]'
                : 'text-zinc-400 hover:text-zinc-200'
            }`}
            title="Dictation"
          >
            {isListening ? (
              <MicOff className="w-4 h-4" />
            ) : (
              <Mic className="w-4 h-4" />
            )}
          </button>

          {/* Text Area */}
          <textarea
            ref={textareaRef}
            rows={1}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder={
              settings.webSearchEnabled
                ? 'Search web & ask Qwen for implementation plans...'
                : 'Ask Qwen anything (Shift+Enter for new line)...'
            }
            disabled={disabled}
            className="flex-1 bg-transparent py-1 text-[13.5px] text-zinc-100 placeholder-zinc-500 resize-none focus:outline-none scrollbar-thin max-h-[160px] leading-relaxed"
          />

          {/* Send / Stop Button */}
          <div className="flex-shrink-0">
            {isStreaming ? (
              <button
                type="button"
                onClick={onStopStreaming}
                className="w-7 h-7 rounded-full bg-zinc-700 hover:bg-zinc-600 text-white flex items-center justify-center transition-all"
                title="Stop"
              >
                <Square className="w-3 h-3 fill-current" />
              </button>
            ) : (
              <button
                type="button"
                onClick={() => handleSubmit()}
                className={`w-7 h-7 rounded-full flex items-center justify-center transition-all ${
                  input.trim() && !disabled
                    ? 'bg-[#0a84ff] hover:bg-[#0071e3] text-white cursor-pointer shadow-sm'
                    : 'bg-zinc-800 text-zinc-500 hover:text-zinc-300 cursor-pointer'
                }`}
                title={input.trim() ? 'Send' : 'Type a message to send'}
              >
                <ArrowUp className="w-3.5 h-3.5 stroke-[2.5]" />
              </button>
            )}
          </div>
        </div>
      </div>

      {micError && (
        <p className="text-[11px] text-[#ff453a] px-2 mt-1 transition-all">{micError}</p>
      )}

      {/* Subdued Minimalist Footer Details */}
      <div className="flex items-center justify-between text-[11px] text-zinc-500 px-2 mt-1.5">
        <button
          onClick={onOpenSettings}
          className="flex items-center gap-1 hover:text-zinc-300 transition-colors"
        >
          <span>{settings.modelName}</span>
          <span>•</span>
          <span>{contextMessageCount} in context</span>
        </button>

        <div className="flex items-center gap-2">
          {input.length > 0 && <span>~{tokenCount} tokens</span>}
          <button
            onClick={onOpenSettings}
            className="hover:text-zinc-300 transition-colors"
            title="Settings"
          >
            <Sliders className="w-3 h-3" />
          </button>
        </div>
      </div>
    </div>
  );
};
