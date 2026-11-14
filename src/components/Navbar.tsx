'use client';

import React from 'react';
import {
  Menu,
  Plus,
  FileText,
} from 'lucide-react';
import { ConnectionStatus, Settings } from '@/types';

interface NavbarProps {
  onToggleSidebar: () => void;
  onOpenSettings: (tab?: 'account' | 'tunnel' | 'search' | 'parameters' | 'prompt' | 'data') => void;
  onNewChat: () => void;
  activeTitle: string;
  connectionStatus: ConnectionStatus;
  settings: Settings;
  onExportDocx: () => void;
  user?: { name?: string | null; email?: string | null; image?: string | null } | null;
  neonConnected?: boolean;
}

export const Navbar: React.FC<NavbarProps> = ({
  onToggleSidebar,
  onOpenSettings,
  onNewChat,
  activeTitle,
  connectionStatus,
  settings,
  onExportDocx,
  user,
  neonConnected = false,
}) => {
  const userInitials = (user?.name || user?.email || 'Guest')[0].toUpperCase();

  return (
    <header className="h-11 border-b border-white/[0.06] bg-black/60 backdrop-blur-xl px-3 flex items-center justify-between sticky top-0 z-20 select-none">
      {/* Left: Sidebar Toggle & Title */}
      <div className="flex items-center gap-2 min-w-0">
        <button
          onClick={onToggleSidebar}
          className="p-1 rounded-md text-zinc-400 hover:text-white hover:bg-white/5 transition-colors"
          title="Toggle sidebar"
        >
          <Menu className="w-4 h-4" />
        </button>

        <span className="text-[13px] font-medium text-zinc-200 truncate max-w-[200px] sm:max-w-md">
          {activeTitle || 'New Chat'}
        </span>
      </div>

      {/* Right Actions: Apple-style minimalist controls */}
      <div className="flex items-center gap-2">
        {/* Model & Kaggle Status pill (clicking opens Tunnel config) */}
        <button
          onClick={() => onOpenSettings('tunnel')}
          className="flex items-center gap-1.5 px-2 py-0.5 rounded-md hover:bg-white/5 text-[11px] text-zinc-400 hover:text-zinc-200 transition-colors"
          title="Kaggle Tunnel Status — Click to configure"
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
          <span className="font-medium truncate max-w-[130px]">{settings.modelName}</span>
        </button>

        {/* Export chat as Word DOCX */}
        <button
          onClick={onExportDocx}
          className="flex items-center gap-1 px-2 py-1 rounded-md hover:bg-white/5 text-[11px] text-zinc-300 hover:text-white transition-colors"
          title="Export complete conversation as Word document (.docx)"
        >
          <FileText className="w-3.5 h-3.5 text-[#0a84ff]" />
          <span>DOCX</span>
        </button>

        {/* New Chat */}
        <button
          onClick={onNewChat}
          className="p-1 rounded-md text-zinc-400 hover:text-white hover:bg-white/5 transition-colors"
          title="New Chat"
        >
          <Plus className="w-4 h-4" />
        </button>

        {/* Profile / Account Avatar (Single Settings Navigation Button) */}
        <button
          onClick={() => onOpenSettings('account')}
          className="relative ml-0.5 flex items-center justify-center rounded-full hover:ring-2 hover:ring-white/20 transition-all p-0.5"
          title={`Account & Settings (${user?.name || 'Omkar'})`}
        >
          {user?.image ? (
            <img
              src={user.image}
              alt={user.name || 'User'}
              className="w-6 h-6 rounded-full object-cover border border-white/10"
            />
          ) : (
            <div className="w-6 h-6 rounded-full bg-gradient-to-br from-[#0a84ff] to-[#5e5ce6] text-white text-[10px] font-semibold flex items-center justify-center">
              {userInitials}
            </div>
          )}
          {neonConnected && (
            <span
              className="absolute -bottom-0.5 -right-0.5 w-1.5 h-1.5 rounded-full bg-[#30d158] ring-1 ring-black"
              title="Neon DB Cloud Connected"
            />
          )}
        </button>
      </div>
    </header>
  );
};
