'use client';

import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useSession } from 'next-auth/react';
import { Sidebar } from '@/components/Sidebar';
import { Navbar } from '@/components/Navbar';
import { ChatMessage } from '@/components/ChatMessage';
import { ChatInput } from '@/components/ChatInput';
import { WelcomeScreen } from '@/components/WelcomeScreen';
import { SettingsModal } from '@/components/SettingsModal';
import { Conversation, Message, Settings, ConnectionStatus } from '@/types';
import { DEFAULT_SETTINGS } from '@/lib/constants';
import {
  getSavedActiveId,
  saveActiveId,
  exportAllData,
  importAllData,
} from '@/lib/storage';
import { generateId, prepareContextMessages } from '@/lib/utils';
import { exportConversationToDocx } from '@/lib/docxExport';
import { shouldPerformWebSearch, generateGeminiTitle } from '@/lib/geminiTitler';
import { db } from '@/lib/db';
import {
  getCloudStatus,
  pullCloudData,
  pushConversationToCloud,
  pushSettingsToCloud,
  deleteConversationFromCloud,
  clearAllConversationsFromCloud,
} from '@/lib/sync';

export default function ChatApp() {
  const { data: session } = useSession();
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [settings, setSettings] = useState<Settings>(DEFAULT_SETTINGS);
  const [connectionStatus, setConnectionStatus] = useState<ConnectionStatus>('idle');
  const [isStreaming, setIsStreaming] = useState(false);
  const [isSidebarOpen, setIsSidebarOpen] = useState(true);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [settingsTab, setSettingsTab] = useState<
    'account' | 'tunnel' | 'search' | 'parameters' | 'prompt' | 'data'
  >('account');
  const [isLoaded, setIsLoaded] = useState(false);
  const [neonConnected, setNeonConnected] = useState(false);

  const abortControllerRef = useRef<AbortController | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Active user identifier (deterministic per email)
  const currentUserId =
    session?.user?.id ||
    (session?.user?.email
      ? 'usr_' + btoa(session.user.email.toLowerCase()).replace(/[^a-zA-Z0-9]/g, '').slice(0, 20)
      : 'usr_local_omkar');

  // Active conversation object
  const activeConversation = conversations.find((c) => c.id === activeId) || null;

  // Open settings on specific tab
  const handleOpenSettings = (
    tab: 'account' | 'tunnel' | 'search' | 'parameters' | 'prompt' | 'data' = 'account'
  ) => {
    setSettingsTab(tab);
    setIsSettingsOpen(true);
  };

  // Initial load from Persistent DB (IndexedDB + LocalStorage fallback)
  useEffect(() => {
    async function loadData() {
      // 1. Instant local render per user (0ms)
      const [loadedSettings, loadedConversations] = await Promise.all([
        db.getSettings(currentUserId),
        db.getAllConversations(currentUserId),
      ]);
      const loadedActiveId = getSavedActiveId();

      setSettings(loadedSettings);
      setConversations(loadedConversations);

      if (loadedActiveId && loadedConversations.some((c) => c.id === loadedActiveId)) {
        setActiveId(loadedActiveId);
      } else if (loadedConversations.length > 0) {
        setActiveId(loadedConversations[0].id);
      } else {
        setActiveId(null);
      }

      setIsLoaded(true);

      // 2. Initial Kaggle tunnel health check
      checkConnection(loadedSettings);

      // Responsive sidebar check
      if (window.innerWidth < 768) {
        setIsSidebarOpen(false);
      }

      // 3. Check Neon Database cloud status
      try {
        const cloud = await getCloudStatus();
        setNeonConnected(cloud.neonConnected);

        // If Neon is online, pull this user's cloud records
        if (cloud.neonConnected && currentUserId) {
          const cloudData = await pullCloudData(currentUserId);
          if (cloudData?.conversations && Array.isArray(cloudData.conversations)) {
            setConversations(cloudData.conversations);
            db.saveAllConversations(cloudData.conversations, currentUserId);
            if (cloudData.conversations.length > 0) {
              setActiveId(cloudData.conversations[0].id);
            }
          }

          if (cloudData?.settings) {
            setSettings(cloudData.settings);
            db.saveSettings(cloudData.settings, currentUserId);
          }
        }
      } catch (e) {
        console.warn('Background cloud sync initialization warning:', e);
      }
    }
    loadData();
  }, [currentUserId]);

  // Save changes to Persistent DB whenever conversations change
  useEffect(() => {
    if (isLoaded) {
      db.saveAllConversations(conversations, currentUserId);
    }
  }, [conversations, isLoaded, currentUserId]);

  // Save activeId
  useEffect(() => {
    if (isLoaded) {
      saveActiveId(activeId);
    }
  }, [activeId, isLoaded]);

  // Auto scroll to bottom
  const scrollToBottom = useCallback((smooth = true) => {
    messagesEndRef.current?.scrollIntoView({
      behavior: smooth ? 'smooth' : 'auto',
    });
  }, []);

  useEffect(() => {
    scrollToBottom(false);
  }, [activeId]);

  useEffect(() => {
    if (isStreaming) {
      scrollToBottom(true);
    }
  }, [activeConversation?.messages, isStreaming, scrollToBottom]);

  // Keyboard shortcuts
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'n') {
        e.preventDefault();
        handleNewChat();
      }
      if ((e.ctrlKey || e.metaKey) && e.key === ',') {
        e.preventDefault();
        handleOpenSettings('account');
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  // Check ngrok tunnel health
  const checkConnection = async (currentSettings: Settings) => {
    setConnectionStatus('checking');
    try {
      const res = await fetch('/api/health', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ngrokUrl: currentSettings.ngrokUrl,
          apiKey: currentSettings.apiKey,
        }),
      });
      const data = await res.json();
      if (data.status === 'ok') {
        setConnectionStatus('connected');
      } else {
        setConnectionStatus('error');
      }
    } catch {
      setConnectionStatus('error');
    }
  };

  // Create new conversation
  const handleNewChat = () => {
    if (isStreaming) {
      handleStopStreaming();
    }
    const newConv: Conversation = {
      id: generateId(),
      title: 'New Chat',
      createdAt: Date.now(),
      updatedAt: Date.now(),
      messages: [],
    };

    setConversations((prev) => [newConv, ...prev]);
    setActiveId(newConv.id);

    // Sync to cloud
    if (neonConnected) {
      pushConversationToCloud(currentUserId, newConv).catch(() => {});
    }
  };

  // Select conversation
  const handleSelectConversation = (id: string) => {
    if (isStreaming) {
      handleStopStreaming();
    }
    setActiveId(id);
    if (window.innerWidth < 768) {
      setIsSidebarOpen(false);
    }
  };

  // Delete conversation
  const handleDeleteConversation = (id: string) => {
    setConversations((prev) => {
      const updated = prev.filter((c) => c.id !== id);
      if (activeId === id) {
        setActiveId(updated.length > 0 ? updated[0].id : null);
      }
      return updated;
    });
    db.deleteConversation(id, currentUserId);
    if (neonConnected) {
      deleteConversationFromCloud(currentUserId, id).catch(() => {});
    }
  };

  // Rename conversation
  const handleRenameConversation = (id: string, newTitle: string) => {
    setConversations((prev) => {
      const updated = prev.map((c) =>
        c.id === id ? { ...c, title: newTitle, updatedAt: Date.now() } : c
      );
      const target = updated.find((c) => c.id === id);
      if (target && neonConnected) {
        pushConversationToCloud(currentUserId, target).catch(() => {});
      }
      return updated;
    });
  };

  // Toggle Pin
  const handleTogglePin = (id: string) => {
    setConversations((prev) => {
      const updated = prev.map((c) => (c.id === id ? { ...c, pinned: !c.pinned } : c));
      const target = updated.find((c) => c.id === id);
      if (target && neonConnected) {
        pushConversationToCloud(currentUserId, target).catch(() => {});
      }
      return updated;
    });
  };

  // Stop streaming
  const handleStopStreaming = () => {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
      abortControllerRef.current = null;
    }
    setIsStreaming(false);
  };

  // Save Settings
  const handleSaveSettings = (newSettings: Settings) => {
    setSettings(newSettings);
    db.saveSettings(newSettings, currentUserId);
    checkConnection(newSettings);
    if (neonConnected) {
      pushSettingsToCloud(currentUserId, newSettings).catch(() => {});
    }
  };

  // Clear all chats
  const handleClearAllChats = () => {
    setConversations([]);
    setActiveId(null);
    db.clearAllConversations(currentUserId);
    if (neonConnected) {
      clearAllConversationsFromCloud(currentUserId).catch(() => {});
    }
  };

  // Send message implementation with Gemini-like routing & titling
  const handleSendMessage = async (text: string) => {
    if (!text.trim() || isStreaming) return;

    let targetConvId = activeId;
    let currentConv = activeConversation;

    // Smart Gemini-style titling
    const geminiTitle = generateGeminiTitle(text);

    // If no active conversation, create one
    if (!targetConvId || !currentConv) {
      const newConv: Conversation = {
        id: generateId(),
        title: geminiTitle,
        createdAt: Date.now(),
        updatedAt: Date.now(),
        messages: [],
      };
      targetConvId = newConv.id;
      currentConv = newConv;
      setConversations((prev) => [newConv, ...prev]);
      setActiveId(newConv.id);
    } else if (
      (currentConv.title === 'New Chat' || currentConv.title === 'New Conversation') &&
      geminiTitle !== 'New Chat'
    ) {
      // Dynamic renaming when substantive question arrives
      currentConv.title = geminiTitle;
      setConversations((prev) =>
        prev.map((c) => (c.id === targetConvId ? { ...c, title: geminiTitle } : c))
      );
    }

    const userMessage: Message = {
      id: generateId(),
      role: 'user',
      content: text.trim(),
      timestamp: Date.now(),
    };

    const assistantMessageId = generateId();
    const initialAssistantMessage: Message = {
      id: assistantMessageId,
      role: 'assistant',
      content: '',
      timestamp: Date.now(),
      isStreaming: true,
      modelUsed: settings.modelName,
    };

    // Update conversation with user message and placeholder assistant message
    setConversations((prev) =>
      prev.map((c) => {
        if (c.id !== targetConvId) return c;
        return {
          ...c,
          updatedAt: Date.now(),
          messages: [...c.messages, userMessage, initialAssistantMessage],
        };
      })
    );

    setIsStreaming(true);

    const abortController = new AbortController();
    abortControllerRef.current = abortController;

    try {
      // Intelligent Intent Detection: Only search the web if query requires live data (never for "hi")
      let searchContext = '';
      let searchSources: Array<{ title: string; url: string }> = [];

      const needsWebGrounding = settings.webSearchEnabled && shouldPerformWebSearch(text);

      if (needsWebGrounding) {
        try {
          const searchRes = await fetch('/api/search', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              query: text,
              serperApiKey: settings.serperApiKey,
              tavilyKey: settings.tavilyApiKey,
              googleApiKey: settings.googleApiKey,
              googleCx: settings.googleCx,
            }),
            signal: abortController.signal,
          });

          if (searchRes.ok) {
            const searchData = await searchRes.json();
            if (searchData.context) {
              searchContext = searchData.context;
              searchSources = searchData.sources || [];

              // Attach sources to assistant message
              setConversations((prev) =>
                prev.map((c) => {
                  if (c.id !== targetConvId) return c;
                  return {
                    ...c,
                    messages: c.messages.map((m) =>
                      m.id === assistantMessageId ? { ...m, sources: searchSources } : m
                    ),
                  };
                })
              );
            }
          }
        } catch (searchErr) {
          console.warn('Web search grounding warning (proceeding directly with model):', searchErr);
        }
      }

      // Prepare context messages according to contextLimit
      const priorMessages = currentConv?.messages || [];
      const messagesToSend = prepareContextMessages(
        priorMessages,
        text.trim(),
        settings,
        searchContext
      );

      const response = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          messages: messagesToSend,
          settings,
        }),
        signal: abortController.signal,
      });

      if (!response.ok) {
        const errJson = await response.json().catch(() => ({}));
        throw new Error(errJson.error || `HTTP error ${response.status}`);
      }

      // Streaming response
      if (settings.stream && response.body) {
        const reader = response.body.getReader();
        const decoder = new TextDecoder();
        let accumulatedText = '';
        let buffer = '';

        while (true) {
          const { done, value } = await reader.read();
          if (done) break;

          buffer += decoder.decode(value, { stream: true });
          const lines = buffer.split('\n');
          buffer = lines.pop() || '';

          for (const line of lines) {
            const trimmed = line.trim();
            if (!trimmed || trimmed.startsWith(':')) continue;

            let dataStr = trimmed;
            if (trimmed.startsWith('data: ')) {
              dataStr = trimmed.slice(6).trim();
            }

            if (dataStr === '[DONE]') {
              break;
            }

            try {
              const parsed = JSON.parse(dataStr);

              if (parsed.error) {
                const errMsg =
                  typeof parsed.error === 'string'
                    ? parsed.error
                    : parsed.error.message || JSON.stringify(parsed.error);
                accumulatedText += `\n\n⚠️ **Model Stream Error:** ${errMsg}`;
              } else {
                // Support OpenAI delta format, reasoning models (QwQ / DeepSeek), and Ollama native stream format
                const delta =
                  parsed.choices?.[0]?.delta?.content ??
                  parsed.choices?.[0]?.delta?.reasoning_content ??
                  parsed.choices?.[0]?.text ??
                  parsed.message?.content ??
                  parsed.response ??
                  '';

                if (delta) {
                  accumulatedText += delta;
                  // Update message in state
                  setConversations((prev) =>
                    prev.map((c) => {
                      if (c.id !== targetConvId) return c;
                      return {
                        ...c,
                        messages: c.messages.map((m) =>
                          m.id === assistantMessageId
                            ? { ...m, content: accumulatedText }
                            : m
                        ),
                      };
                    })
                  );
                }
              }
            } catch {
              // Incomplete JSON chunk, will be picked up on next iteration
            }
          }
        }

        // Finalize streaming
        setConversations((prev) => {
          const updated = prev.map((c) => {
            if (c.id !== targetConvId) return c;
            return {
              ...c,
              updatedAt: Date.now(),
              messages: c.messages.map((m) =>
                m.id === assistantMessageId
                  ? { ...m, isStreaming: false, content: accumulatedText || '*(Empty response)*' }
                  : m
              ),
            };
          });

          // Cloud sync finished conversation
          const updatedConv = updated.find((c) => c.id === targetConvId);
          if (updatedConv && neonConnected) {
            pushConversationToCloud(currentUserId, updatedConv).catch(() => {});
          }

          return updated;
        });
      } else {
        // Non-streaming response
        const data = await response.json();
        const content = data.choices?.[0]?.message?.content || '*(No response)*';

        setConversations((prev) => {
          const updated = prev.map((c) => {
            if (c.id !== targetConvId) return c;
            return {
              ...c,
              updatedAt: Date.now(),
              messages: c.messages.map((m) =>
                m.id === assistantMessageId
                  ? { ...m, isStreaming: false, content }
                  : m
              ),
            };
          });

          const updatedConv = updated.find((c) => c.id === targetConvId);
          if (updatedConv && neonConnected) {
            pushConversationToCloud(currentUserId, updatedConv).catch(() => {});
          }

          return updated;
        });
      }
    } catch (err: unknown) {
      if ((err as Error)?.name === 'AbortError') {
        // User deliberately aborted
        setConversations((prev) =>
          prev.map((c) => {
            if (c.id !== targetConvId) return c;
            return {
              ...c,
              messages: c.messages.map((m) =>
                m.id === assistantMessageId ? { ...m, isStreaming: false } : m
              ),
            };
          })
        );
      } else {
        const errorMsg =
          (err as Error)?.message ||
          'Failed to reach Qwen model via ngrok tunnel. Please check if your Kaggle notebook is active.';
        setConnectionStatus('error');
        setConversations((prev) =>
          prev.map((c) => {
            if (c.id !== targetConvId) return c;
            return {
              ...c,
              messages: c.messages.map((m) =>
                m.id === assistantMessageId
                  ? {
                      ...m,
                      isStreaming: false,
                      error: true,
                      content: errorMsg,
                    }
                  : m
              ),
            };
          })
        );
      }
    } finally {
      setIsStreaming(false);
      abortControllerRef.current = null;
    }
  };

  // Regenerate last response
  const handleRegenerate = () => {
    if (!activeConversation || isStreaming) return;
    const msgs = activeConversation.messages;
    if (msgs.length === 0) return;

    let lastUserIndex = -1;
    for (let i = msgs.length - 1; i >= 0; i--) {
      if (msgs[i].role === 'user') {
        lastUserIndex = i;
        break;
      }
    }

    if (lastUserIndex === -1) return;

    const userPrompt = msgs[lastUserIndex].content;
    const sliced = msgs.slice(0, lastUserIndex);
    setConversations((prev) =>
      prev.map((c) => (c.id === activeId ? { ...c, messages: sliced } : c))
    );

    handleSendMessage(userPrompt);
  };

  // Edit user message
  const handleEditMessage = (messageId: string, newContent: string) => {
    if (!activeConversation || isStreaming) return;
    const msgs = activeConversation.messages;
    const index = msgs.findIndex((m) => m.id === messageId);
    if (index === -1) return;

    const sliced = msgs.slice(0, index);
    setConversations((prev) =>
      prev.map((c) => (c.id === activeId ? { ...c, messages: sliced } : c))
    );

    handleSendMessage(newContent);
  };

  // Export complete conversation to Word (.docx)
  const handleExportCurrentDocx = () => {
    if (!activeConversation || activeConversation.messages.length === 0) {
      alert('Current conversation is empty.');
      return;
    }
    exportConversationToDocx(activeConversation);
  };

  // Toggle Web Search
  const handleToggleWebSearch = () => {
    setSettings((prev) => {
      const updated = { ...prev, webSearchEnabled: !prev.webSearchEnabled };
      db.saveSettings(updated);
      if (neonConnected) {
        pushSettingsToCloud(currentUserId, updated).catch(() => {});
      }
      return updated;
    });
  };

  // Export all conversations JSON
  const handleExportAllJSON = () => {
    const jsonStr = exportAllData();
    const blob = new Blob([jsonStr], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `qwen_chat_backup_${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  // Import conversations JSON
  const handleTriggerImport = () => {
    fileInputRef.current?.click();
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = async (event) => {
      const content = event.target?.result as string;
      const res = importAllData(content);
      if (res.success) {
        const loaded = await db.getAllConversations();
        setConversations(loaded);
        if (loaded.length > 0) {
          setActiveId(loaded[0].id);
        }
        alert(`Successfully imported ${res.count} conversations.`);
      } else {
        alert(`Import failed: ${res.error}`);
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  return (
    <div className="flex h-screen w-full bg-black text-zinc-100 overflow-hidden font-sans">
      {/* Hidden File Input for JSON Backup Import */}
      <input
        ref={fileInputRef}
        type="file"
        accept=".json"
        onChange={handleFileChange}
        className="hidden"
      />

      {/* Sidebar with iOS Styling */}
      <Sidebar
        isOpen={isSidebarOpen}
        onToggleOpen={() => setIsSidebarOpen((prev) => !prev)}
        conversations={conversations}
        activeId={activeId}
        onSelectConversation={handleSelectConversation}
        onNewChat={handleNewChat}
        onDeleteConversation={handleDeleteConversation}
        onRenameConversation={handleRenameConversation}
        onTogglePin={handleTogglePin}
        onOpenSettings={() => handleOpenSettings('account')}
        connectionStatus={connectionStatus}
        settings={settings}
        onExport={handleExportAllJSON}
        onImport={handleTriggerImport}
      />

      {/* Main Chat Workspace */}
      <div className="flex-1 flex flex-col h-full min-w-0 bg-black relative">
        {/* Top Navbar */}
        <Navbar
          onToggleSidebar={() => setIsSidebarOpen((prev) => !prev)}
          onOpenSettings={handleOpenSettings}
          onNewChat={handleNewChat}
          activeTitle={activeConversation?.title || ''}
          connectionStatus={connectionStatus}
          settings={settings}
          onExportDocx={handleExportCurrentDocx}
          user={
            session?.user || {
              name: 'Omkar',
              email: 'omkar@antigravity.ai',
              image: null,
            }
          }
          neonConnected={neonConnected}
        />

        {/* Message Stream Area */}
        <main className="flex-1 overflow-y-auto scrollbar-thin relative flex flex-col">
          {!activeConversation || activeConversation.messages.length === 0 ? (
            <div className="my-auto">
              <WelcomeScreen
                onSelectPrompt={handleSendMessage}
                connectionStatus={connectionStatus}
                settings={settings}
                onOpenSettings={handleOpenSettings}
                userName={session?.user?.name || 'Omkar'}
                userImage={session?.user?.image}
                neonConnected={neonConnected}
              />
            </div>
          ) : (
            <div className="space-y-0.5 pb-6">
              {activeConversation.messages.map((message, index) => (
                <ChatMessage
                  key={message.id}
                  message={message}
                  isLast={index === activeConversation.messages.length - 1}
                  onRegenerate={handleRegenerate}
                  onEdit={(newContent) => handleEditMessage(message.id, newContent)}
                  onOpenSettings={() => handleOpenSettings('tunnel')}
                />
              ))}
              <div ref={messagesEndRef} className="h-4" />
            </div>
          )}
        </main>

        {/* Floating Input Area */}
        <div className="relative z-10 bg-gradient-to-t from-black via-black/90 to-transparent pt-1">
          <ChatInput
            onSendMessage={handleSendMessage}
            onStopStreaming={handleStopStreaming}
            isStreaming={isStreaming}
            settings={settings}
            onOpenSettings={() => handleOpenSettings('tunnel')}
            contextMessageCount={activeConversation ? activeConversation.messages.length : 0}
            onToggleWebSearch={handleToggleWebSearch}
          />
        </div>
      </div>

      {/* Single Unified Settings Modal */}
      <SettingsModal
        isOpen={isSettingsOpen}
        onClose={() => setIsSettingsOpen(false)}
        settings={settings}
        onSaveSettings={handleSaveSettings}
        onClearAllChats={handleClearAllChats}
        initialTab={settingsTab}
      />
    </div>
  );
}
