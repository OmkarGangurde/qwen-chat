'use client';

import React, { useState } from 'react';
import { Check, Copy } from 'lucide-react';
import hljs from 'highlight.js';

interface CodeBlockProps {
  language?: string;
  value: string;
}

export const CodeBlock: React.FC<CodeBlockProps> = ({ language = 'text', value }) => {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch (err) {
      console.error('Failed to copy: ', err);
    }
  };

  const getHighlightedCode = () => {
    try {
      if (language && hljs.getLanguage(language)) {
        return hljs.highlight(value, { language }).value;
      }
      return hljs.highlightAuto(value).value;
    } catch {
      return value;
    }
  };

  return (
    <div className="relative my-3 rounded-xl overflow-hidden border border-white/[0.08] bg-[#161618] text-xs group">
      {/* macOS Window Titlebar */}
      <div className="flex items-center justify-between px-3.5 py-1.5 bg-[#1c1c1e] border-b border-white/[0.06] text-[11px] text-zinc-400 select-none">
        <div className="flex items-center gap-2">
          <div className="flex gap-1.5 items-center">
            <span className="w-2.5 h-2.5 rounded-full bg-[#ff5f56]/80 inline-block"></span>
            <span className="w-2.5 h-2.5 rounded-full bg-[#ffbd2e]/80 inline-block"></span>
            <span className="w-2.5 h-2.5 rounded-full bg-[#27c93f]/80 inline-block"></span>
          </div>
          <span className="text-[11px] font-medium text-zinc-400 tracking-wide ml-2 uppercase font-mono">
            {language || 'code'}
          </span>
        </div>

        <button
          onClick={handleCopy}
          className="flex items-center gap-1 px-2 py-0.5 rounded-md hover:bg-white/10 text-zinc-400 hover:text-zinc-200 transition-colors text-[11px]"
          title="Copy code"
        >
          {copied ? (
            <>
              <Check className="w-3 h-3 text-[#30d158]" />
              <span className="text-[#30d158] font-medium">Copied</span>
            </>
          ) : (
            <>
              <Copy className="w-3 h-3" />
              <span>Copy</span>
            </>
          )}
        </button>
      </div>

      {/* Code Content */}
      <pre className="overflow-x-auto text-[12px] leading-relaxed text-zinc-200 font-mono scrollbar-thin">
        <code dangerouslySetInnerHTML={{ __html: getHighlightedCode() }} />
      </pre>
    </div>
  );
};
