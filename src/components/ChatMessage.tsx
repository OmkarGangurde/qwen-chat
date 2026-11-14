'use client';

import React, { useState } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { Message } from '@/types';
import { CodeBlock } from './CodeBlock';
import { downloadAsDocx } from '@/lib/docxExport';
import {
  Copy,
  Check,
  RotateCw,
  Volume2,
  VolumeX,
  Pencil,
  AlertCircle,
  Sliders,
  Cpu,
  FileText,
  FileDown,
  Globe,
  ExternalLink,
} from 'lucide-react';

interface ChatMessageProps {
  message: Message;
  isLast: boolean;
  onRegenerate?: () => void;
  onEdit?: (newContent: string) => void;
  onOpenSettings?: () => void;
}

export const ChatMessage: React.FC<ChatMessageProps> = ({
  message,
  isLast,
  onRegenerate,
  onEdit,
  onOpenSettings,
}) => {
  const [copied, setCopied] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [editContent, setEditContent] = useState(message.content);

  const isUser = message.role === 'user';
  const isAssistant = message.role === 'assistant';

  // Intelligent Document Artifact Detection (like Gemini Canvas / Artifacts)
  const documentArtifact = React.useMemo(() => {
    if (isUser || !message.content || message.content.length < 150) return null;
    const lower = message.content.toLowerCase();
    const hasDocHeader =
      message.content.includes('# ') &&
      (lower.includes('plan') ||
        lower.includes('architecture') ||
        lower.includes('specification') ||
        lower.includes('proposal') ||
        lower.includes('document') ||
        lower.includes('roadmap') ||
        lower.includes('guide'));
    const sectionCount = (message.content.match(/^##\s+/gm) || []).length;
    const isDoc = hasDocHeader || (sectionCount >= 2 && message.content.length > 250);

    if (!isDoc) return null;

    // Extract title from first markdown heading
    const titleMatch = message.content.match(/^#\s+(.+)$/m) || message.content.match(/^##\s+(.+)$/m);
    const title = titleMatch ? titleMatch[1].replace(/[#*`_]/g, '').trim() : 'Technical Implementation Document';
    const wordCount = message.content.trim().split(/\s+/).length;

    return { title, wordCount };
  }, [isUser, message.content]);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(message.content);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch (e) {
      console.error(e);
    }
  };

  const handleSpeech = () => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;

    if (isSpeaking) {
      window.speechSynthesis.cancel();
      setIsSpeaking(false);
    } else {
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(message.content);
      utterance.onend = () => setIsSpeaking(false);
      utterance.onerror = () => setIsSpeaking(false);
      setIsSpeaking(true);
      window.speechSynthesis.speak(utterance);
    }
  };

  const handleSaveEdit = () => {
    if (editContent.trim() && onEdit) {
      onEdit(editContent);
      setIsEditing(false);
    }
  };

  return (
    <div className={`w-full py-3.5 px-4 md:px-6 group ${isUser ? 'flex justify-end' : ''}`}>
      <div
        className={`w-full max-w-3xl ${
          isUser ? 'flex flex-col items-end' : 'flex gap-3.5 items-start'
        }`}
      >
        {/* Assistant Avatar - Minimal Apple Style */}
        {!isUser && (
          <div className="w-6 h-6 rounded-lg bg-zinc-800/90 border border-white/[0.08] flex items-center justify-center text-zinc-300 flex-shrink-0 mt-0.5">
            <Cpu className="w-3.5 h-3.5 text-[#0a84ff]" />
          </div>
        )}

        {/* Message Container */}
        <div className={`min-w-0 ${isUser ? 'max-w-[85%] sm:max-w-[75%]' : 'flex-1'}`}>
          {/* User Message Bubble */}
          {isUser ? (
            isEditing ? (
              <div className="w-full min-w-[280px] sm:min-w-[400px] space-y-2">
                <textarea
                  value={editContent}
                  onChange={(e) => setEditContent(e.target.value)}
                  className="w-full p-3 rounded-xl bg-[#1c1c1e] border border-white/20 text-zinc-100 text-[13px] leading-relaxed focus:outline-none focus:ring-1 focus:ring-[#0a84ff] resize-y min-h-[80px]"
                />
                <div className="flex gap-2 justify-end">
                  <button
                    onClick={() => setIsEditing(false)}
                    className="px-3 py-1 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-300 text-xs transition-colors"
                  >
                    Cancel
                  </button>
                  <button
                    onClick={handleSaveEdit}
                    className="px-3 py-1 rounded-lg bg-[#0a84ff] hover:bg-[#0071e3] text-white text-xs font-medium transition-colors"
                  >
                    Resubmit
                  </button>
                </div>
              </div>
            ) : (
              <div className="flex flex-col items-end">
                <div className="bg-[#0a84ff] text-white px-3.5 py-2 rounded-2xl rounded-tr-sm text-[13.5px] leading-relaxed break-words shadow-sm">
                  {message.content}
                </div>
                {/* User action bar on hover */}
                <div className="opacity-0 group-hover:opacity-100 transition-opacity flex items-center gap-1.5 mt-1 text-[11px] text-zinc-500">
                  <button
                    onClick={() => setIsEditing(true)}
                    className="hover:text-zinc-300 transition-colors p-0.5"
                    title="Edit prompt"
                  >
                    <Pencil className="w-3 h-3" />
                  </button>
                  <button
                    onClick={handleCopy}
                    className="hover:text-zinc-300 transition-colors p-0.5"
                    title="Copy text"
                  >
                    <Copy className="w-3 h-3" />
                  </button>
                  <span>
                    {new Date(message.timestamp).toLocaleTimeString([], {
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </span>
                </div>
              </div>
            )
          ) : (
            /* Assistant Message Layout */
            <div>
              {/* Header Label */}
              <div className="flex items-center gap-2 mb-1">
                <span className="text-[12px] font-medium text-zinc-300">Qwen 27B</span>
                {message.modelUsed && (
                  <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-zinc-800 text-zinc-400">
                    {message.modelUsed}
                  </span>
                )}
                <span className="text-[11px] text-zinc-600 ml-auto">
                  {new Date(message.timestamp).toLocaleTimeString([], {
                    hour: '2-digit',
                    minute: '2-digit',
                  })}
                </span>
              </div>

              {/* Error Message */}
              {message.error ? (
                <div className="mt-1.5 p-3 rounded-xl bg-[#ff453a]/10 border border-[#ff453a]/25 text-[#ff453a] text-xs space-y-2">
                  <div className="flex items-start gap-2">
                    <AlertCircle className="w-4 h-4 flex-shrink-0 mt-0.5" />
                    <div className="flex-1 leading-relaxed">
                      <p className="font-medium">Connection Interrupted</p>
                      <p className="text-[11.5px] opacity-90 mt-0.5">{message.content}</p>
                    </div>
                  </div>
                  {onOpenSettings && (
                    <button
                      onClick={onOpenSettings}
                      className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#ff453a]/20 hover:bg-[#ff453a]/30 text-white text-[11px] font-medium transition-colors"
                    >
                      <Sliders className="w-3 h-3" />
                      <span>Update Tunnel URL in Settings</span>
                    </button>
                  )}
                </div>
              ) : (
                /* Markdown Rendered Content or Thinking Animation */
                <div>
                  {!message.content && message.isStreaming ? (
                    <div className="flex items-center gap-2.5 py-1.5 text-zinc-400 text-xs select-none">
                      <div className="flex items-center gap-1">
                        <span className="w-2 h-2 rounded-full bg-[#0a84ff] animate-ping opacity-75" />
                        <span className="w-2 h-2 rounded-full bg-[#0a84ff] animate-pulse" />
                      </div>
                      <span className="text-[12px] text-zinc-400 animate-pulse">
                        Thinking & evaluating context on Kaggle GPU...
                      </span>
                    </div>
                  ) : (
                    <div className="prose text-zinc-200 text-[13.5px] leading-relaxed break-words">
                      <ReactMarkdown
                        remarkPlugins={[remarkGfm]}
                        components={{
                          code({ inline, className, children, ...props }: any) {
                            const match = /language-(\w+)/.exec(className || '');
                            const codeString = String(children).replace(/\n$/, '');
                            if (!inline && (match || codeString.includes('\n'))) {
                              return (
                                <CodeBlock
                                  language={match ? match[1] : 'text'}
                                  value={codeString}
                                />
                              );
                            }
                            return (
                              <code
                                className="px-1.5 py-0.5 rounded bg-zinc-800/80 text-[#64d2ff] font-mono text-[12px] border border-white/[0.06]"
                                {...props}
                              >
                                {children}
                              </code>
                            );
                          },
                          table({ children }) {
                            return (
                              <div className="my-2.5 overflow-x-auto rounded-lg border border-white/[0.08]">
                                <table className="min-w-full divide-y divide-white/[0.08] bg-[#161618] text-xs">
                                  {children}
                                </table>
                              </div>
                            );
                          },
                          th({ children }) {
                            return (
                              <th className="px-3 py-2 text-left text-[11px] font-semibold text-zinc-400 bg-white/[0.02]">
                                {children}
                              </th>
                            );
                          },
                          td({ children }) {
                            return (
                              <td className="px-3 py-1.5 text-xs text-zinc-300 border-t border-white/[0.06]">
                                {children}
                              </td>
                            );
                          },
                          ul({ children }) {
                            return <ul className="list-disc pl-4 space-y-1 my-1.5">{children}</ul>;
                          },
                          ol({ children }) {
                            return <ol className="list-decimal pl-4 space-y-1 my-1.5">{children}</ol>;
                          },
                          blockquote({ children }) {
                            return (
                              <blockquote className="border-l-2 border-zinc-600 pl-3 py-0.5 text-zinc-400 my-1.5 italic text-xs">
                                {children}
                              </blockquote>
                            );
                          },
                        }}
                      >
                        {message.content}
                      </ReactMarkdown>

                      {/* Streaming indicator */}
                      {message.isStreaming && (
                        <span className="inline-block w-1.5 h-3.5 bg-[#0a84ff] ml-1 animate-pulse align-middle rounded-sm" />
                      )}
                    </div>
                  )}
                </div>
              )}

              {/* Gemini-Style Interactive Document Card (Only rendered when a Document or Plan was generated) */}
              {documentArtifact && (
                <div className="mb-3.5 p-3 rounded-xl bg-[#1c1c1e] border border-white/[0.08] flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-md">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="w-8 h-8 rounded-lg bg-[#0a84ff]/10 border border-[#0a84ff]/25 flex items-center justify-center text-[#0a84ff] flex-shrink-0">
                      <FileText className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <h4 className="text-[12.5px] font-semibold text-zinc-100 truncate">
                          {documentArtifact.title}
                        </h4>
                        <span className="text-[9.5px] font-mono px-1.5 py-0.2 rounded bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                          Document
                        </span>
                      </div>
                      <p className="text-[11px] text-zinc-500">
                        {documentArtifact.wordCount} words • Executive Technical Document
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 flex-shrink-0 self-end sm:self-auto">
                    <button
                      onClick={() => downloadAsDocx(documentArtifact.title, message.content)}
                      className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#0a84ff] hover:bg-[#0071e3] text-white text-[11.5px] font-medium transition-colors shadow-sm"
                      title="Download as Microsoft Word document (.docx)"
                    >
                      <FileText className="w-3.5 h-3.5" />
                      <span>Download .docx</span>
                    </button>
                    <button
                      onClick={() => {
                        const blob = new Blob([message.content], { type: 'text/markdown' });
                        const url = URL.createObjectURL(blob);
                        const a = document.createElement('a');
                        a.href = url;
                        a.download = `${documentArtifact.title.replace(/[^a-z0-9]/gi, '_').toLowerCase()}.md`;
                        a.click();
                        URL.revokeObjectURL(url);
                      }}
                      className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-zinc-300 hover:text-white text-[11.5px] transition-colors"
                      title="Download Markdown file (.md)"
                    >
                      <FileDown className="w-3.5 h-3.5 text-zinc-400" />
                      <span>.md</span>
                    </button>
                  </div>
                </div>
              )}

              {/* Live Web Search Sources - Gemini Style */}
              {message.sources && message.sources.length > 0 && (
                <div className="mb-2.5 pb-2 border-b border-white/[0.06]">
                  <div className="flex items-center gap-1.5 text-[11px] text-zinc-400 font-medium mb-1.5">
                    <Globe className="w-3 h-3 text-[#0a84ff]" />
                    <span>Grounding Sources ({message.sources.length})</span>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {message.sources.map((s, idx) => {
                      let domain = '';
                      try {
                        domain = new URL(s.url).hostname.replace('www.', '');
                      } catch {
                        domain = 'source';
                      }
                      return (
                        <a
                          key={idx}
                          href={s.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#1c1c1e] hover:bg-[#2c2c2e] border border-white/[0.06] text-[10.5px] text-zinc-300 hover:text-white transition-colors"
                          title={s.title}
                        >
                          <span className="truncate max-w-[140px]">{domain}</span>
                          <ExternalLink className="w-2.5 h-2.5 text-zinc-500" />
                        </a>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Action Bar */}
              {!message.isStreaming && !message.error && (
                <div className="flex items-center gap-1.5 mt-2 text-zinc-500 text-xs opacity-0 group-hover:opacity-100 transition-opacity">
                  <button
                    onClick={handleCopy}
                    className="p-1 rounded hover:bg-white/5 hover:text-zinc-300 transition-colors"
                    title="Copy response"
                  >
                    {copied ? (
                      <Check className="w-3.5 h-3.5 text-[#30d158]" />
                    ) : (
                      <Copy className="w-3.5 h-3.5" />
                    )}
                  </button>

                  <button
                    onClick={handleSpeech}
                    className={`p-1 rounded hover:bg-white/5 hover:text-zinc-300 transition-colors ${
                      isSpeaking ? 'text-[#0a84ff]' : ''
                    }`}
                    title={isSpeaking ? 'Stop reading' : 'Read aloud'}
                  >
                    {isSpeaking ? (
                      <VolumeX className="w-3.5 h-3.5" />
                    ) : (
                      <Volume2 className="w-3.5 h-3.5" />
                    )}
                  </button>

                  {isLast && onRegenerate && (
                    <button
                      onClick={onRegenerate}
                      className="p-1 rounded hover:bg-white/5 hover:text-zinc-300 transition-colors ml-auto"
                      title="Regenerate"
                    >
                      <RotateCw className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
