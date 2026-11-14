'use client';

import React, { useState, useMemo } from 'react';
import {
  Plus,
  Trash2,
  Edit2,
  Check,
  X,
  Search,
  Settings as SettingsIcon,
  Pin,
  SquarePen,
  Download,
  Upload,
  SidebarClose,
  MessageSquare,
} from 'lucide-react';
import { Conversation, ConnectionStatus, Settings } from '@/types';
import { formatRelativeDate } from '@/lib/utils';

interface SidebarProps {
  conversations: Conversation[];
  activeId: string | null;
  onSelectConversation: (id: string) => void;
  onNewChat: () => void;
  onDeleteConversation: (id: string) => void;
  onRenameConversation: (id: string, newTitle: string) => void;
  onTogglePin: (id: string) => void;
  onOpenSettings: () => void;
  connectionStatus: ConnectionStatus;
  settings: Settings;
  isOpen: boolean;
  onToggleOpen: () => void;
  onExport: () => void;
  onImport: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({
  conversations,
  activeId,
  onSelectConversation,
  onNewChat,
  onDeleteConversation,
  onRenameConversation,
  onTogglePin,
  onOpenSettings,
  connectionStatus,
  settings,
  isOpen,
  onToggleOpen,
  onExport,
  onImport,
}) => {
  const [search, setSearch] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState('');

  const groupedConversations = useMemo(() => {
    let filtered = conversations.filter(
      (c) =>
        c.title.toLowerCase().includes(search.toLowerCase()) ||
        c.messages.some((m) => m.content.toLowerCase().includes(search.toLowerCase()))
    );

    const pinned = filtered.filter((c) => c.pinned);
    const unpinned = filtered.filter((c) => !c.pinned);

    const groups: { [key: string]: Conversation[] } = {};

    if (pinned.length > 0) {
      groups['Pinned'] = pinned;
    }

    unpinned.forEach((conv) => {
      const label = formatRelativeDate(conv.updatedAt || conv.createdAt);
      if (!groups[label]) groups[label] = [];
      groups[label].push(conv);
    });

    return groups;
  }, [conversations, search]);

  const startRename = (conv: Conversation, e: React.MouseEvent) => {
    e.stopPropagation();
    setEditingId(conv.id);
    setEditTitle(conv.title);
  };

  const saveRename = (id: string, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    if (editTitle.trim()) {
      onRenameConversation(id, editTitle.trim());
    }
    setEditingId(null);
  };

  const cancelRename = (e: React.MouseEvent) => {
    e.stopPropagation();
    setEditingId(null);
  };

  return (
    <>
      {/* Mobile backdrop */}
      {isOpen && (
        <div
          onClick={onToggleOpen}
          className="fixed inset-0 bg-black/60 backdrop-blur-sm z-20 md:hidden"
        />
      )}

      {/* Sidebar - Apple Sidebar Style */}
      <aside
        className={`fixed md:static inset-y-0 left-0 z-30 w-64 flex flex-col bg-[#121214] border-r border-white/[0.06] transition-transform duration-200 ease-out select-none ${
          isOpen ? 'translate-x-0' : '-translate-x-full md:translate-x-0 md:w-0 md:border-r-0 md:overflow-hidden'
        }`}
      >
        {/* Top Header */}
        <div className="h-12 px-3 border-b border-white/[0.06] flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="text-[13px] font-semibold text-zinc-100 tracking-tight">
              Chats
            </span>
            <span className="text-[10px] font-mono px-1.5 py-0.2 rounded bg-zinc-800 text-zinc-400">
              Qwen 27B
            </span>
          </div>

          <div className="flex items-center gap-1">
            <button
              onClick={onNewChat}
              className="flex items-center gap-1 px-2 py-1 rounded-md bg-white/[0.06] hover:bg-white/[0.1] text-zinc-300 hover:text-white transition-colors text-xs font-medium"
              title="New Chat"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>New</span>
            </button>
            <button
              onClick={onToggleOpen}
              className="p-1 rounded-md hover:bg-white/10 text-zinc-400 hover:text-white md:hidden"
              title="Close sidebar"
            >
              <SidebarClose className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Search Bar - iOS Spotlight Style */}
        <div className="p-2.5">
          <div className="relative">
            <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-zinc-500" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search"
              className="w-full bg-[#1c1c1e] border border-transparent focus:border-white/10 rounded-lg pl-8 pr-2.5 py-1 text-[12px] text-zinc-200 placeholder-zinc-500 focus:outline-none transition-colors"
            />
            {search && (
              <button
                onClick={() => setSearch('')}
                className="absolute right-2 top-1/2 -translate-y-1/2 text-zinc-500 hover:text-zinc-300"
              >
                <X className="w-3 h-3" />
              </button>
            )}
          </div>
        </div>

        {/* Conversations List */}
        <div className="flex-1 overflow-y-auto px-1.5 py-1 space-y-3 scrollbar-thin">
          {conversations.length === 0 ? (
            <div className="text-center py-10 px-4 text-xs text-zinc-500">
              No conversations
            </div>
          ) : Object.keys(groupedConversations).length === 0 ? (
            <div className="text-center py-6 text-[11px] text-zinc-500">
              No results
            </div>
          ) : (
            Object.entries(groupedConversations).map(([groupTitle, convs]) => (
              <div key={groupTitle} className="space-y-0.5">
                <div className="px-2.5 py-1 text-[10px] font-semibold text-zinc-500 uppercase tracking-wider">
                  {groupTitle}
                </div>
                {convs.map((conv) => {
                  const isActive = conv.id === activeId;
                  const isEditing = conv.id === editingId;

                  return (
                    <div
                      key={conv.id}
                      onClick={() => onSelectConversation(conv.id)}
                      className={`group relative flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-[12.5px] cursor-pointer transition-colors ${
                        isActive
                          ? 'bg-white/[0.08] text-white font-medium'
                          : 'text-zinc-400 hover:text-zinc-200 hover:bg-white/[0.03]'
                      }`}
                    >
                      {/* Title or Edit Input */}
                      {isEditing ? (
                        <div
                          className="flex items-center gap-1 flex-1 min-w-0"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <input
                            type="text"
                            value={editTitle}
                            onChange={(e) => setEditTitle(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') saveRename(conv.id);
                              if (e.key === 'Escape') setEditingId(null);
                            }}
                            autoFocus
                            className="w-full bg-[#1c1c1e] border border-white/20 rounded px-1.5 py-0.5 text-xs text-white focus:outline-none"
                          />
                          <button
                            onClick={(e) => saveRename(conv.id, e)}
                            className="p-0.5 text-zinc-300 hover:text-white"
                          >
                            <Check className="w-3 h-3" />
                          </button>
                        </div>
                      ) : (
                        <span className="truncate flex-1">{conv.title}</span>
                      )}

                      {/* Row Actions on Hover */}
                      {!isEditing && (
                        <div className="hidden group-hover:flex items-center gap-1 text-zinc-500">
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              onTogglePin(conv.id);
                            }}
                            className={`p-0.5 hover:text-zinc-200 ${
                              conv.pinned ? 'text-[#ff9f0a]' : ''
                            }`}
                            title="Pin"
                          >
                            <Pin className="w-2.5 h-2.5" />
                          </button>
                          <button
                            onClick={(e) => startRename(conv, e)}
                            className="p-0.5 hover:text-zinc-200"
                            title="Rename"
                          >
                            <Edit2 className="w-2.5 h-2.5" />
                          </button>
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              if (confirm('Delete chat?')) {
                                onDeleteConversation(conv.id);
                              }
                            }}
                            className="p-0.5 hover:text-[#ff453a]"
                            title="Delete"
                          >
                            <Trash2 className="w-2.5 h-2.5" />
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            ))
          )}
        </div>

        {/* Footer - Minimal iOS Style */}
        <div className="p-2 border-t border-white/[0.06] bg-[#121214] space-y-1">
          <div
            onClick={onOpenSettings}
            className="flex items-center justify-between px-2.5 py-1.5 rounded-lg hover:bg-white/[0.04] cursor-pointer transition-colors text-xs"
          >
            <div className="flex items-center gap-2 min-w-0">
              <span
                className={`w-2 h-2 rounded-full flex-shrink-0 ${
                  connectionStatus === 'connected'
                    ? 'bg-[#30d158]'
                    : connectionStatus === 'checking'
                    ? 'bg-[#ffd60a]'
                    : 'bg-[#ff453a]'
                }`}
              />
              <span className="text-[11.5px] text-zinc-300 truncate">
                {connectionStatus === 'connected' ? 'Connected' : 'Offline'}
              </span>
            </div>
            <SettingsIcon className="w-3.5 h-3.5 text-zinc-400" />
          </div>

          <div className="flex items-center justify-between px-2.5 text-[10.5px] text-zinc-500">
            <span>{conversations.length} saved</span>
            <div className="flex items-center gap-2">
              <button onClick={onExport} className="hover:text-zinc-300">
                Export
              </button>
              <span>•</span>
              <button onClick={onImport} className="hover:text-zinc-300">
                Import
              </button>
            </div>
          </div>
        </div>
      </aside>
    </>
  );
};
