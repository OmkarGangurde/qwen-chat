'use client';

import React, { useState, useEffect } from 'react';
import {
  X,
  RefreshCw,
  CheckCircle2,
  XCircle,
  Sliders,
  Server,
  Cpu,
  FileCode,
  Trash2,
  User,
  Cloud,
  Database,
  ShieldCheck,
  LogOut,
  LogIn,
  Search,
  ExternalLink,
} from 'lucide-react';
import { useSession, signIn, signOut } from 'next-auth/react';
import { Settings, HealthResponse } from '@/types';
import { DEFAULT_SETTINGS } from '@/lib/constants';
import { getCloudStatus, CloudStatus, pullCloudData, pushAllConversationsToCloud, pushSettingsToCloud } from '@/lib/sync';

interface SettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  settings: Settings;
  onSaveSettings: (settings: Settings) => void;
  onClearAllChats: () => void;
  initialTab?: 'account' | 'tunnel' | 'search' | 'parameters' | 'prompt' | 'data';
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  isOpen,
  onClose,
  settings,
  onSaveSettings,
  onClearAllChats,
  initialTab = 'account',
}) => {
  const { data: session, status: authStatus } = useSession();
  const [form, setForm] = useState<Settings>(settings);
  const [activeTab, setActiveTab] = useState<'account' | 'tunnel' | 'search' | 'parameters' | 'prompt' | 'data'>(
    initialTab
  );

  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState<HealthResponse | null>(null);
  const [checkingQuota, setCheckingQuota] = useState(false);
  const [quotaData, setQuotaData] = useState<any>(null);

  // Cloud status state
  const [cloudStatus, setCloudStatus] = useState<CloudStatus | null>(null);
  const [isSyncing, setIsSyncing] = useState(false);
  const [syncMessage, setSyncMessage] = useState<string | null>(null);
  const [customName, setCustomName] = useState('');
  const [customEmail, setCustomEmail] = useState('');
  const [isAuthenticating, setIsAuthenticating] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  // Load cloud status & sync form on modal open
  useEffect(() => {
    if (isOpen) {
      setForm(settings);
      setTestResult(null);
      setQuotaData(null);
      setActiveTab(initialTab);
      refreshCloudStatus();
    }
  }, [isOpen, settings, initialTab]);

  const refreshCloudStatus = async () => {
    try {
      const status = await getCloudStatus();
      setCloudStatus(status);
    } catch (e) {
      console.warn('Failed to fetch cloud status:', e);
    }
  };

  const handleCredentialsSignIn = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const emailToUse = customEmail.trim().toLowerCase();
    if (!emailToUse || !emailToUse.includes('@')) {
      setAuthError('Please enter a valid email address');
      return;
    }
    setIsAuthenticating(true);
    setAuthError(null);
    try {
      const res = await signIn('credentials', {
        name: customName.trim() || emailToUse.split('@')[0],
        email: emailToUse,
        redirect: false,
      });
      if (res?.error) {
        setAuthError(res.error);
      } else {
        await refreshCloudStatus();
        window.location.reload();
      }
    } catch (err: unknown) {
      setAuthError(err instanceof Error ? err.message : 'Sign in failed');
    } finally {
      setIsAuthenticating(false);
    }
  };

  const handleSignOut = async () => {
    setIsAuthenticating(true);
    try {
      await signOut({ redirect: false });
      window.location.reload();
    } catch (err) {
      console.warn('Sign out error:', err);
    } finally {
      setIsAuthenticating(false);
    }
  };

  const handleManualSync = async () => {
    const userId = session?.user?.id || 'usr_local_omkar';
    setIsSyncing(true);
    setSyncMessage(null);
    try {
      await pushSettingsToCloud(userId, form);
      const cloudData = await pullCloudData(userId);
      setSyncMessage('Successfully synced with Neon Database!');
      refreshCloudStatus();
    } catch (err: unknown) {
      setSyncMessage(err instanceof Error ? err.message : 'Sync failed');
    } finally {
      setIsSyncing(false);
    }
  };

  const handleTestConnection = async () => {
    setTesting(true);
    setTestResult(null);
    try {
      const res = await fetch('/api/health', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ngrokUrl: form.ngrokUrl,
          apiKey: form.apiKey,
        }),
      });
      const data = await res.json();
      setTestResult(data);
      if (data.status === 'ok' && data.models && data.models.length > 0) {
        if (!data.models.includes(form.modelName)) {
          setForm((prev) => ({ ...prev, modelName: data.models[0] }));
        }
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Network error';
      setTestResult({ status: 'error', error: msg });
    } finally {
      setTesting(false);
    }
  };

  const handleCheckQuota = async () => {
    setCheckingQuota(true);
    try {
      const res = await fetch('/api/search/quota', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          serperApiKey: form.serperApiKey,
          tavilyKey: form.tavilyApiKey,
          googleApiKey: form.googleApiKey,
          googleCx: form.googleCx,
        }),
      });
      if (res.ok) {
        const data = await res.json();
        setQuotaData(data.statuses);
      }
    } catch (e) {
      console.warn('Quota check failed:', e);
    } finally {
      setCheckingQuota(false);
    }
  };

  const handleSave = () => {
    onSaveSettings(form);
    // Background cloud sync
    const userId = session?.user?.id || 'usr_local_omkar';
    pushSettingsToCloud(userId, form).catch(() => {});
    onClose();
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/70 backdrop-blur-md animate-fade-in select-none">
      <div className="relative w-full max-w-xl bg-[#161618] border border-white/[0.08] rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
        {/* iOS Style Navigation Bar */}
        <div className="flex items-center justify-between px-4 py-3 border-b border-white/[0.06] bg-[#1c1c1e]">
          <button
            onClick={onClose}
            className="text-[13px] text-zinc-400 hover:text-zinc-200 transition-colors"
          >
            Cancel
          </button>
          <div className="flex items-center gap-1.5">
            <h2 className="text-[13.5px] font-semibold text-white">Settings</h2>
            {cloudStatus?.neonConnected && (
              <span className="w-1.5 h-1.5 rounded-full bg-[#30d158]" title="Neon DB Connected" />
            )}
          </div>
          <button
            onClick={handleSave}
            className="text-[13px] font-semibold text-[#0a84ff] hover:text-[#0071e3] transition-colors"
          >
            Done
          </button>
        </div>

        {/* Segmented Control - Apple HIG Style */}
        <div className="p-2 sm:p-2.5 border-b border-white/[0.06] bg-[#141416]">
          <div className="grid grid-cols-6 p-0.5 rounded-lg bg-[#2c2c2e] text-[11px] font-medium text-zinc-400">
            <button
              onClick={() => setActiveTab('account')}
              className={`py-1 rounded-md transition-all truncate px-1 ${
                activeTab === 'account'
                  ? 'bg-[#636366]/40 text-white shadow-sm font-semibold'
                  : 'hover:text-zinc-200'
              }`}
            >
              Account
            </button>
            <button
              onClick={() => setActiveTab('tunnel')}
              className={`py-1 rounded-md transition-all truncate px-1 ${
                activeTab === 'tunnel'
                  ? 'bg-[#636366]/40 text-white shadow-sm font-semibold'
                  : 'hover:text-zinc-200'
              }`}
            >
              Tunnel
            </button>
            <button
              onClick={() => setActiveTab('search')}
              className={`py-1 rounded-md transition-all truncate px-1 ${
                activeTab === 'search'
                  ? 'bg-[#636366]/40 text-white shadow-sm font-semibold'
                  : 'hover:text-zinc-200'
              }`}
            >
              Search
            </button>
            <button
              onClick={() => setActiveTab('parameters')}
              className={`py-1 rounded-md transition-all truncate px-1 ${
                activeTab === 'parameters'
                  ? 'bg-[#636366]/40 text-white shadow-sm font-semibold'
                  : 'hover:text-zinc-200'
              }`}
            >
              Engine
            </button>
            <button
              onClick={() => setActiveTab('prompt')}
              className={`py-1 rounded-md transition-all truncate px-1 ${
                activeTab === 'prompt'
                  ? 'bg-[#636366]/40 text-white shadow-sm font-semibold'
                  : 'hover:text-zinc-200'
              }`}
            >
              Prompt
            </button>
            <button
              onClick={() => setActiveTab('data')}
              className={`py-1 rounded-md transition-all truncate px-1 ${
                activeTab === 'data'
                  ? 'bg-[#636366]/40 text-white shadow-sm font-semibold'
                  : 'hover:text-zinc-200'
              }`}
            >
              Data
            </button>
          </div>
        </div>

        {/* Content Body - iOS Inset Grouped Table Style */}
        <div className="flex-1 overflow-y-auto p-4 space-y-4 scrollbar-thin text-xs">
          {/* TAB 1: ACCOUNT & CLOUD */}
          {activeTab === 'account' && (
            <div className="space-y-3">
              {/* Profile Card */}
              <div className="rounded-xl bg-[#1c1c1e] border border-white/[0.06] p-4 space-y-4">
                {session?.user ? (
                  /* Signed In State */
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        {session.user.image ? (
                          <img
                            src={session.user.image}
                            alt="User Avatar"
                            className="w-12 h-12 rounded-full border border-white/10 object-cover"
                          />
                        ) : (
                          <div className="w-12 h-12 rounded-full bg-gradient-to-br from-[#0a84ff] to-[#5e5ce6] flex items-center justify-center text-white text-base font-semibold shadow-inner">
                            {(session.user.name || session.user.email || 'U')[0].toUpperCase()}
                          </div>
                        )}
                        <div>
                          <h3 className="text-[14px] font-semibold text-white">
                            {session.user.name || 'User'}
                          </h3>
                          <p className="text-[11.5px] text-zinc-400">
                            {session.user.email}
                          </p>
                          <span className="inline-flex items-center gap-1.5 mt-1 px-2 py-0.5 rounded text-[10px] font-medium bg-[#30d158]/10 text-[#30d158] border border-[#30d158]/20">
                            <span className="w-1.5 h-1.5 rounded-full bg-[#30d158]" />
                            <span>Signed In — Cloud Sync Active</span>
                          </span>
                        </div>
                      </div>

                      <button
                        onClick={handleSignOut}
                        disabled={isAuthenticating}
                        className="flex items-center gap-1 px-3 py-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-300 text-[11px] font-medium transition-colors"
                      >
                        <LogOut className="w-3.5 h-3.5" />
                        <span>Sign Out</span>
                      </button>
                    </div>

                    <div className="pt-2 border-t border-white/[0.04] text-[11px] text-zinc-400">
                      Your conversations, personal API keys, and custom engine settings are isolated to this user account and safely stored in Neon PostgreSQL.
                    </div>
                  </div>
                ) : (
                  /* Unauthenticated / Sign In Form */
                  <div className="space-y-3">
                    <div className="flex items-start justify-between">
                      <div>
                        <h3 className="text-[13.5px] font-semibold text-white">
                          Sign In / Enter Workspace
                        </h3>
                        <p className="text-[11px] text-zinc-400 mt-0.5">
                          Log in to sync your chats across devices and isolate your personal API keys.
                        </p>
                      </div>
                      <span className="px-2 py-0.5 rounded text-[10px] font-medium bg-zinc-800 text-zinc-400 border border-white/5">
                        Guest / Local
                      </span>
                    </div>

                    <form onSubmit={handleCredentialsSignIn} className="space-y-2.5 pt-1">
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        <div>
                          <label className="block text-[10.5px] text-zinc-400 mb-1">
                            Your Name
                          </label>
                          <input
                            type="text"
                            value={customName}
                            onChange={(e) => setCustomName(e.target.value)}
                            placeholder="e.g. Omkar"
                            className="w-full bg-[#121214] border border-white/[0.08] rounded-lg px-2.5 py-1.5 text-zinc-100 text-[11px] focus:outline-none focus:border-[#0a84ff]"
                          />
                        </div>
                        <div>
                          <label className="block text-[10.5px] text-zinc-400 mb-1">
                            Email Address <span className="text-[#0a84ff]">*</span>
                          </label>
                          <input
                            type="email"
                            required
                            value={customEmail}
                            onChange={(e) => setCustomEmail(e.target.value)}
                            placeholder="e.g. omkar@example.com"
                            className="w-full bg-[#121214] border border-white/[0.08] rounded-lg px-2.5 py-1.5 text-zinc-100 text-[11px] focus:outline-none focus:border-[#0a84ff]"
                          />
                        </div>
                      </div>

                      {authError && (
                        <p className="text-[11px] text-[#ff453a]">{authError}</p>
                      )}

                      <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 pt-1">
                        <button
                          type="submit"
                          disabled={isAuthenticating}
                          className="flex-1 py-1.5 px-3 rounded-lg bg-[#0a84ff] hover:bg-[#0071e3] text-white text-[11px] font-semibold transition-colors flex items-center justify-center gap-1.5 shadow"
                        >
                          {isAuthenticating ? (
                            <>
                              <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                              <span>Authenticating...</span>
                            </>
                          ) : (
                            <>
                              <LogIn className="w-3.5 h-3.5" />
                              <span>Sign In with Email</span>
                            </>
                          )}
                        </button>

                        <button
                          type="button"
                          onClick={() => signIn('google')}
                          className="py-1.5 px-3 rounded-lg bg-white/10 hover:bg-white/15 text-zinc-200 text-[11px] font-medium transition-colors flex items-center justify-center gap-1.5 border border-white/10"
                        >
                          <svg className="w-3.5 h-3.5" viewBox="0 0 24 24">
                            <path
                              fill="#4285F4"
                              d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                            />
                            <path
                              fill="#34A853"
                              d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                            />
                            <path
                              fill="#FBBC05"
                              d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"
                            />
                            <path
                              fill="#EA4335"
                              d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"
                            />
                          </svg>
                          <span>Google Sign In</span>
                        </button>
                      </div>

                      <p className="text-[10px] text-zinc-500 pt-1">
                        Returning users: enter your registered email to immediately resume your chats. No duplicate accounts will ever be created.
                      </p>
                    </form>
                  </div>
                )}
              </div>

              {/* Neon Serverless PostgreSQL Card */}
              <div className="rounded-xl bg-[#1c1c1e] border border-white/[0.06] divide-y divide-white/[0.06] overflow-hidden">
                <div className="p-3 flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Database className="w-4 h-4 text-[#0a84ff]" />
                    <span className="text-zinc-200 font-medium">Neon Serverless PostgreSQL</span>
                  </div>
                  <span
                    className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[10.5px] font-medium ${
                      cloudStatus?.neonConnected
                        ? 'bg-[#30d158]/10 text-[#30d158] border border-[#30d158]/20'
                        : 'bg-zinc-800 text-zinc-400'
                    }`}
                  >
                    <span
                      className={`w-1.5 h-1.5 rounded-full ${
                        cloudStatus?.neonConnected ? 'bg-[#30d158]' : 'bg-zinc-500'
                      }`}
                    />
                    <span>
                      {cloudStatus?.neonConnected
                        ? `Online (${cloudStatus.neonLatency}ms)`
                        : cloudStatus?.neonConfigured
                        ? 'Connecting...'
                        : 'Local IndexedDB Mode'}
                    </span>
                  </span>
                </div>

                <div className="p-3 space-y-2 text-zinc-400 text-[11px]">
                  <p>
                    {cloudStatus?.neonConnected
                      ? `Neon database is live on Vercel. All your conversations, messages, settings, and API keys are continuously synchronized to PostgreSQL with serverless auto-scaling.`
                      : `Running in local IndexedDB mode. When hosted on Vercel, attach the Neon Postgres integration to automatically sync across all your devices.`}
                  </p>

                  <div className="flex items-center justify-between pt-1">
                    <span className="text-zinc-500">Dual Sync Architecture</span>
                    <span className="text-zinc-300 font-mono text-[10.5px]">
                      IndexedDB (0ms) ⇄ Neon Cloud
                    </span>
                  </div>

                  <div className="flex items-center justify-between pt-1">
                    <span className="text-zinc-500">Security & Privacy</span>
                    <span className="text-emerald-400 font-medium flex items-center gap-1">
                      <ShieldCheck className="w-3 h-3" /> TLS Enforced / Isolated per user
                    </span>
                  </div>
                </div>

                {/* Cloud Sync Action */}
                <div className="p-3 bg-white/[0.02] flex items-center justify-between">
                  <div>
                    <span className="text-zinc-200 font-medium text-xs">Cloud Synchronization</span>
                    <p className="text-[10.5px] text-zinc-500">
                      Sync chats and settings between browser and Neon DB
                    </p>
                  </div>
                  <button
                    onClick={handleManualSync}
                    disabled={isSyncing}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#0a84ff] hover:bg-[#0071e3] text-white text-[11px] font-medium transition-colors shadow-sm disabled:opacity-50"
                  >
                    <RefreshCw className={`w-3 h-3 ${isSyncing ? 'animate-spin' : ''}`} />
                    <span>{isSyncing ? 'Syncing...' : 'Sync Cloud Now'}</span>
                  </button>
                </div>

                {syncMessage && (
                  <div className="p-2.5 bg-emerald-500/10 border-t border-emerald-500/20 text-emerald-400 text-[11px]">
                    {syncMessage}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* TAB 2: TUNNEL (KAGGLE / NGROK) */}
          {activeTab === 'tunnel' && (
            <div className="space-y-3">
              <p className="text-[11px] text-zinc-400 px-1">
                Connect your hosted Qwen 3.8 27B model running on Kaggle via secure Ngrok tunnel.
              </p>

              <div className="rounded-xl bg-[#1c1c1e] border border-white/[0.06] divide-y divide-white/[0.06] overflow-hidden">
                <div className="p-3 space-y-1.5">
                  <div className="flex justify-between items-center">
                    <span className="text-zinc-300 font-medium">Ngrok Tunnel URL</span>
                    <button
                      onClick={handleTestConnection}
                      disabled={testing || !form.ngrokUrl.trim()}
                      className="text-[11px] text-[#0a84ff] hover:underline disabled:text-zinc-600 flex items-center gap-1 font-medium"
                    >
                      <RefreshCw className={`w-3 h-3 ${testing ? 'animate-spin' : ''}`} />
                      <span>{testing ? 'Testing...' : 'Test Connection'}</span>
                    </button>
                  </div>
                  <input
                    type="text"
                    value={form.ngrokUrl}
                    onChange={(e) => setForm({ ...form, ngrokUrl: e.target.value })}
                    placeholder="https://...ngrok-free.app/v1"
                    className="w-full bg-[#121214] border border-white/[0.06] rounded-lg px-2.5 py-1.5 text-zinc-100 font-mono text-[11.5px] focus:outline-none focus:border-white/20"
                  />
                </div>

                <div className="p-3 space-y-1">
                  <span className="text-zinc-300 font-medium">Model Identifier</span>
                  <input
                    type="text"
                    value={form.modelName}
                    onChange={(e) => setForm({ ...form, modelName: e.target.value })}
                    placeholder="e.g. qwen3.8:27b"
                    className="w-full bg-[#121214] border border-white/[0.06] rounded-lg px-2.5 py-1.5 text-zinc-100 text-[11.5px] focus:outline-none focus:border-white/20"
                  />
                </div>

                <div className="p-3 space-y-1">
                  <span className="text-zinc-300 font-medium">API Key (Optional)</span>
                  <input
                    type="password"
                    value={form.apiKey}
                    onChange={(e) => setForm({ ...form, apiKey: e.target.value })}
                    placeholder="None required for Kaggle / Ollama"
                    className="w-full bg-[#121214] border border-white/[0.06] rounded-lg px-2.5 py-1.5 text-zinc-100 text-[11.5px] focus:outline-none focus:border-white/20"
                  />
                </div>
              </div>

              {/* Test Result Callout */}
              {testResult && (
                <div
                  className={`p-3 rounded-xl text-xs space-y-1 border ${
                    testResult.status === 'ok'
                      ? 'bg-[#30d158]/10 border-[#30d158]/20 text-[#30d158]'
                      : 'bg-[#ff453a]/10 border-[#ff453a]/20 text-[#ff453a]'
                  }`}
                >
                  <div className="flex items-center gap-1.5 font-medium">
                    {testResult.status === 'ok' ? (
                      <>
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>Connected ({testResult.latency}ms)</span>
                      </>
                    ) : (
                      <>
                        <XCircle className="w-3.5 h-3.5" />
                        <span>Connection Failed</span>
                      </>
                    )}
                  </div>
                  {testResult.error && (
                    <p className="text-[11px] opacity-90">{testResult.error}</p>
                  )}
                  {testResult.models && testResult.models.length > 0 && (
                    <div className="pt-1.5 flex flex-wrap gap-1">
                      {testResult.models.map((m) => (
                        <button
                          key={m}
                          onClick={() => setForm({ ...form, modelName: m })}
                          className="px-2 py-0.5 rounded bg-zinc-800 text-zinc-200 text-[10.5px] font-mono hover:bg-zinc-700"
                        >
                          Use: {m}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {/* TAB 3: SEARCH & LIVE QUOTAS */}
          {activeTab === 'search' && (
            <div className="space-y-3">
              <div className="rounded-xl bg-[#1c1c1e] border border-white/[0.06] divide-y divide-white/[0.06] overflow-hidden">
                {/* Live Web Search Switch */}
                <div className="p-3 flex items-center justify-between">
                  <div>
                    <span className="text-zinc-300 font-medium">Live Web Search (Gemini Grounding)</span>
                    <p className="text-[10.5px] text-zinc-500">
                      Searches live Google/Tavily/DuckDuckGo to retrieve real-time context
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setForm({ ...form, webSearchEnabled: !form.webSearchEnabled })}
                    className={`relative inline-flex h-5 w-9 flex-shrink-0 cursor-pointer rounded-full transition-colors duration-200 ease-in-out ${
                      form.webSearchEnabled ? 'bg-[#30d158]' : 'bg-zinc-700'
                    }`}
                  >
                    <span
                      className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition duration-200 ease-in-out mt-0.5 ${
                        form.webSearchEnabled ? 'translate-x-4 ml-0.5' : 'translate-x-0.5'
                      }`}
                    />
                  </button>
                </div>

                {/* Serper.dev Key */}
                <div className="p-3 space-y-1">
                  <div className="flex justify-between items-center">
                    <span className="text-zinc-300 font-medium">Serper.dev (Google Search API)</span>
                    {form.serperApiKey ? (
                      <span className="text-[10px] text-emerald-400 font-medium">Key Configured</span>
                    ) : (
                      <a
                        href="https://serper.dev"
                        target="_blank"
                        rel="noreferrer"
                        className="text-[10px] text-[#0a84ff] hover:underline"
                      >
                        Get free key ↗
                      </a>
                    )}
                  </div>
                  <input
                    type="password"
                    value={form.serperApiKey || ''}
                    onChange={(e) => setForm({ ...form, serperApiKey: e.target.value })}
                    placeholder="Enter your personal Serper key (saved to your cloud account)"
                    className="w-full bg-[#121214] border border-white/[0.06] rounded-lg px-2.5 py-1.5 text-zinc-100 font-mono text-[11px] focus:outline-none"
                  />
                  <p className="text-[10px] text-zinc-500">Stored privately in your Neon cloud user profile</p>
                </div>

                {/* Tavily AI Key */}
                <div className="p-3 space-y-1">
                  <div className="flex justify-between items-center">
                    <span className="text-zinc-300 font-medium">Tavily AI (Deep Research & Code)</span>
                    {form.tavilyApiKey ? (
                      <span className="text-[10px] text-emerald-400 font-medium">Key Configured</span>
                    ) : (
                      <a
                        href="https://tavily.com"
                        target="_blank"
                        rel="noreferrer"
                        className="text-[10px] text-[#0a84ff] hover:underline"
                      >
                        Get free key ↗
                      </a>
                    )}
                  </div>
                  <input
                    type="password"
                    value={form.tavilyApiKey || ''}
                    onChange={(e) => setForm({ ...form, tavilyApiKey: e.target.value })}
                    placeholder="tvly-... (saved to your cloud account)"
                    className="w-full bg-[#121214] border border-white/[0.06] rounded-lg px-2.5 py-1.5 text-zinc-100 font-mono text-[11px] focus:outline-none"
                  />
                  <p className="text-[10px] text-zinc-500">Stored privately in your Neon cloud user profile</p>
                </div>

                {/* DuckDuckGo Indicator */}
                <div className="p-3 flex items-center justify-between text-zinc-400">
                  <div>
                    <span className="text-zinc-300 font-medium">DuckDuckGo (Free Fallback)</span>
                    <p className="text-[10.5px] text-zinc-500">Active when no personal keys are provided (100% free, no key needed)</p>
                  </div>
                  <span className="text-[11px] text-[#30d158] font-medium">Always Ready</span>
                </div>

                {/* Check Quota Button */}
                <div className="p-3 bg-white/[0.02] flex items-center justify-between">
                  <div>
                    <span className="text-zinc-200 font-medium text-xs">Verify Live Quotas</span>
                    <p className="text-[10.5px] text-zinc-500">Ping search APIs and verify remaining limits</p>
                  </div>
                  <button
                    type="button"
                    onClick={handleCheckQuota}
                    disabled={checkingQuota}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#0a84ff] hover:bg-[#0071e3] text-white text-[11px] font-medium transition-colors shadow-sm disabled:opacity-50"
                  >
                    <RefreshCw className={`w-3 h-3 ${checkingQuota ? 'animate-spin' : ''}`} />
                    <span>{checkingQuota ? 'Checking...' : 'Check Live Quotas'}</span>
                  </button>
                </div>

                {/* Quota Result Cards */}
                {quotaData && (
                  <div className="p-3 space-y-2 bg-[#141416] border-t border-white/[0.06]">
                    {Object.entries(quotaData).map(([key, item]: [string, any]) => (
                      <div
                        key={key}
                        className="p-2.5 rounded-lg bg-[#1c1c1e] border border-white/[0.04] flex items-center justify-between text-xs"
                      >
                        <div className="space-y-0.5">
                          <div className="flex items-center gap-1.5">
                            <span
                              className={`w-2 h-2 rounded-full ${
                                item.status === 'active'
                                  ? 'bg-[#30d158]'
                                  : item.status === 'quota_exceeded'
                                  ? 'bg-[#ffd60a]'
                                  : item.status === 'not_configured'
                                  ? 'bg-zinc-600'
                                  : 'bg-[#ff453a]'
                              }`}
                            />
                            <span className="font-semibold text-zinc-200">{item.provider}</span>
                            {item.planInfo && (
                              <span className="text-[10px] font-mono px-1.5 py-0.2 rounded bg-white/5 text-zinc-400">
                                {item.planInfo}
                              </span>
                            )}
                          </div>
                          <p className="text-[11px] text-zinc-500 pl-3.5">{item.message}</p>
                        </div>
                        {item.latency > 0 && (
                          <span className="text-[10.5px] font-mono text-zinc-400">
                            {item.latency}ms
                          </span>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* TAB 4: GENERATION PARAMETERS */}
          {activeTab === 'parameters' && (
            <div className="space-y-3">
              <div className="rounded-xl bg-[#1c1c1e] border border-white/[0.06] divide-y divide-white/[0.06] overflow-hidden text-xs">
                {/* Context Limit */}
                <div className="p-3 space-y-1.5">
                  <div className="flex justify-between items-center">
                    <span className="text-zinc-300 font-medium">Context Preservation Window</span>
                    <span className="text-zinc-400 font-mono text-[11px]">
                      {form.contextLimit === 0 ? 'Full History (Gemini-style)' : `Last ${form.contextLimit} msgs`}
                    </span>
                  </div>
                  <input
                    type="range"
                    min="0"
                    max="50"
                    step="5"
                    value={form.contextLimit}
                    onChange={(e) => setForm({ ...form, contextLimit: Number(e.target.value) })}
                    className="w-full accent-[#0a84ff] bg-zinc-700 h-1 rounded-lg appearance-none cursor-pointer"
                  />
                  <p className="text-[10.5px] text-zinc-500">
                    When model or Kaggle reboots, full conversation context is fed to the new instance.
                  </p>
                </div>

                {/* Temperature */}
                <div className="p-3 space-y-1.5">
                  <div className="flex justify-between items-center">
                    <span className="text-zinc-300 font-medium">Temperature</span>
                    <span className="text-zinc-400 font-mono text-[11px]">{form.temperature}</span>
                  </div>
                  <input
                    type="range"
                    min="0.0"
                    max="1.5"
                    step="0.05"
                    value={form.temperature}
                    onChange={(e) => setForm({ ...form, temperature: parseFloat(e.target.value) })}
                    className="w-full accent-[#0a84ff] bg-zinc-700 h-1 rounded-lg appearance-none cursor-pointer"
                  />
                </div>

                {/* Max Tokens */}
                <div className="p-3 space-y-1.5">
                  <div className="flex justify-between items-center">
                    <span className="text-zinc-300 font-medium">Max Output Tokens</span>
                    <span className="text-zinc-400 font-mono text-[11px]">{form.maxTokens} tokens</span>
                  </div>
                  <input
                    type="range"
                    min="512"
                    max="8192"
                    step="256"
                    value={form.maxTokens}
                    onChange={(e) => setForm({ ...form, maxTokens: Number(e.target.value) })}
                    className="w-full accent-[#0a84ff] bg-zinc-700 h-1 rounded-lg appearance-none cursor-pointer"
                  />
                </div>

                {/* Stream Switch */}
                <div className="p-3 flex items-center justify-between">
                  <span className="text-zinc-300 font-medium">Live Word-by-Word Streaming</span>
                  <button
                    type="button"
                    onClick={() => setForm({ ...form, stream: !form.stream })}
                    className={`relative inline-flex h-5 w-9 flex-shrink-0 cursor-pointer rounded-full transition-colors duration-200 ease-in-out ${
                      form.stream ? 'bg-[#30d158]' : 'bg-zinc-700'
                    }`}
                  >
                    <span
                      className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition duration-200 ease-in-out mt-0.5 ${
                        form.stream ? 'translate-x-4 ml-0.5' : 'translate-x-0.5'
                      }`}
                    />
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* TAB 5: SYSTEM PROMPT */}
          {activeTab === 'prompt' && (
            <div className="space-y-2 text-xs">
              <div className="flex justify-between items-center px-1">
                <span className="text-zinc-400 font-medium">Uncensored System Persona</span>
                <button
                  onClick={() => setForm({ ...form, systemPrompt: DEFAULT_SETTINGS.systemPrompt })}
                  className="text-[11px] text-[#0a84ff] hover:underline"
                >
                  Reset to Default
                </button>
              </div>
              <textarea
                rows={8}
                value={form.systemPrompt}
                onChange={(e) => setForm({ ...form, systemPrompt: e.target.value })}
                className="w-full p-3 rounded-xl bg-[#1c1c1e] border border-white/[0.06] text-zinc-200 text-xs leading-relaxed focus:outline-none focus:border-white/20 resize-y font-mono"
              />
            </div>
          )}

          {/* TAB 6: DATA & BACKUP */}
          {activeTab === 'data' && (
            <div className="space-y-3 text-xs">
              <div className="rounded-xl bg-[#1c1c1e] border border-white/[0.06] divide-y divide-white/[0.06] overflow-hidden">
                <button
                  onClick={() => {
                    if (confirm('Delete all saved conversations? This will clear local IndexedDB and Neon cloud records.')) {
                      onClearAllChats();
                      onClose();
                    }
                  }}
                  className="w-full p-3 text-left text-[#ff453a] hover:bg-white/[0.02] font-medium transition-colors"
                >
                  Clear All Chat History
                </button>

                <button
                  onClick={() => {
                    if (confirm('Reset settings to factory defaults?')) {
                      setForm(DEFAULT_SETTINGS);
                    }
                  }}
                  className="w-full p-3 text-left text-zinc-400 hover:text-zinc-200 hover:bg-white/[0.02] transition-colors"
                >
                  Reset Settings to Default
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
