import { useCallback, useEffect, useRef, useState } from 'react';
import { open, save } from '@tauri-apps/plugin-dialog';
import { getCurrentWebview } from '@tauri-apps/api/webview';
import { generateAllChartsZip } from './utils/exportAllCharts';
import {
  Activity,
  BarChart3,
  Download,
  FileSpreadsheet,
  FileJson,
  FolderOpen,
  GitCompare,
  HeartPulse,
  MessageSquareText,
  Moon,
  Search,
  ShieldCheck,
  Sparkles,
  Sun,
  Trash2,
  UploadCloud,
  Users,
  X,
  Zap,
} from 'lucide-react';
import type { AnalyticsResponse, AppTab, ChatSummary, SentimentMode } from './types/analytics';
import {
  exportChatCsv,
  fetchAnalytics,
  loadChatFile,
  removeLoadedChat,
  saveBinaryFile,
  saveTextFile,
} from './services/tauriApi';
import { OverviewTab } from './features/overview/OverviewTab';
import { ActivityTab } from './features/activity/ActivityTab';
import { WordsEmojisTab } from './features/words/WordsEmojisTab';
import { SentimentTab } from './features/sentiment/SentimentTab';
import { DynamicsTab } from './features/dynamics/DynamicsTab';
import { ExplorerTab } from './features/explorer/ExplorerTab';
import { CompareTab } from './features/compare/CompareTab';
import { WrappedTab } from './features/wrapped/WrappedTab';

const TABS: { id: AppTab; label: string; icon: React.ReactNode }[] = [
  { id: 'overview', label: 'Overview', icon: <BarChart3 className="h-4 w-4" /> },
  { id: 'activity', label: 'Activity & Heatmap', icon: <Activity className="h-4 w-4" /> },
  { id: 'words', label: 'Words & Emojis', icon: <MessageSquareText className="h-4 w-4" /> },
  { id: 'sentiment', label: 'Sentiment', icon: <HeartPulse className="h-4 w-4" /> },
  { id: 'dynamics', label: 'Dynamics', icon: <Users className="h-4 w-4" /> },
  { id: 'explorer', label: 'Explorer', icon: <Search className="h-4 w-4" /> },
  { id: 'compare', label: 'Compare', icon: <GitCompare className="h-4 w-4" /> },
  { id: 'wrapped', label: 'Wrapped', icon: <Sparkles className="h-4 w-4" /> },
];

export function App() {
  const [chats, setChats] = useState<ChatSummary[]>([]);
  const [activeChatId, setActiveChatId] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<AppTab>('overview');
  const [theme, setTheme] = useState<'dark' | 'light'>(() => {
    const saved = localStorage.getItem('wa-pulse-theme');
    return saved === 'light' ? 'light' : 'dark';
  });
  const isDark = theme === 'dark';

  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'light') {
      root.classList.remove('dark');
      root.classList.add('light');
    } else {
      root.classList.remove('light');
      root.classList.add('dark');
    }
    localStorage.setItem('wa-pulse-theme', theme);
  }, [theme]);

  const [selectedUser, setSelectedUser] = useState<string>('All');
  const [startDate, setStartDate] = useState<string>('');
  const [endDate, setEndDate] = useState<string>('');
  const [customStopWords, setCustomStopWords] = useState<string[]>([]);
  const [includeDefaultStopWords, setIncludeDefaultStopWords] = useState<boolean>(true);
  const [explorerQuery, setExplorerQuery] = useState<string>('');
  const [sentimentMode, setSentimentMode] = useState<SentimentMode>('lexicon');
  const [analyticsVersion, setAnalyticsVersion] = useState(0);

  const [analytics, setAnalytics] = useState<AnalyticsResponse | null>(null);
  const [loadingChat, setLoadingChat] = useState(false);
  const [loadingAnalytics, setLoadingAnalytics] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const exportRegistryRef = useRef<Map<string, () => string | null>>(new Map());

  const registerExport = useCallback((key: string, getter: () => string | null) => {
    exportRegistryRef.current.set(key, getter);
  }, []);

  const activeChat = chats.find((c) => c.id === activeChatId) ?? null;

  const handleLoadPath = useCallback(async (filePath: string) => {
    setLoadingChat(true);
    setErrorMessage(null);
    setStatusMessage(null);
    try {
      const summary = await loadChatFile(filePath);
      setChats((prev) => [...prev, summary]);
      setActiveChatId(summary.id);
      setSelectedUser('All');
      setSentimentMode('lexicon');
      setStartDate(summary.minDate);
      setEndDate(summary.maxDate);
      setStatusMessage(
        `Loaded ${summary.totalMessages.toLocaleString()} messages in ${summary.parseTimeMs} ms`
      );
    } catch (err) {
      setErrorMessage(String(err));
    } finally {
      setLoadingChat(false);
    }
  }, []);

  const handleOpenDialog = async () => {
    const selected = await open({
      multiple: false,
      filters: [{ name: 'WhatsApp Export', extensions: ['txt', 'zip'] }],
    });
    if (typeof selected === 'string') {
      await handleLoadPath(selected);
    }
  };

  useEffect(() => {
    let unlisten: (() => void) | undefined;
    getCurrentWebview()
      .onDragDropEvent((event) => {
        if (event.payload.type === 'enter' || event.payload.type === 'over') {
          setIsDragging(true);
        } else if (event.payload.type === 'leave') {
          setIsDragging(false);
        } else if (event.payload.type === 'drop') {
          setIsDragging(false);
          const first = event.payload.paths[0];
          if (first) {
            void handleLoadPath(first);
          }
        }
      })
      .then((fn) => {
        unlisten = fn;
      })
      .catch(() => {});

    return () => {
      if (unlisten) unlisten();
    };
  }, [handleLoadPath]);

  useEffect(() => {
    if (!activeChatId) {
      setAnalytics(null);
      return;
    }
    let cancelled = false;
    setLoadingAnalytics(true);
    fetchAnalytics({
      chatId: activeChatId,
      selectedUser: selectedUser === 'All' ? null : selectedUser,
      startDate: startDate || null,
      endDate: endDate || null,
      customStopWords,
      includeDefaultStopWords,
    })
      .then((res) => {
        if (!cancelled) setAnalytics(res);
      })
      .catch((err) => {
        if (!cancelled) setErrorMessage(String(err));
      })
      .finally(() => {
        if (!cancelled) setLoadingAnalytics(false);
      });

    return () => {
      cancelled = true;
    };
  }, [
    activeChatId,
    selectedUser,
    startDate,
    endDate,
    customStopWords,
    includeDefaultStopWords,
    analyticsVersion,
  ]);

  const handleRemoveChat = async (id: string) => {
    await removeLoadedChat(id);
    setChats((prev) => {
      const next = prev.filter((c) => c.id !== id);
      if (activeChatId === id) {
        const fallback = next[0] ?? null;
        setActiveChatId(fallback?.id ?? null);
        setSelectedUser('All');
        setStartDate(fallback?.minDate ?? '');
        setEndDate(fallback?.maxDate ?? '');
      }
      return next;
    });
  };

  const handleDownloadPlotsZip = async () => {
    if (!analytics) return;
    try {
      setErrorMessage(null);
      const dest = await save({
        defaultPath: `${activeChat?.name ?? 'wa-pulse'}-plots.zip`,
        filters: [{ name: 'ZIP Archive', extensions: ['zip'] }],
      });
      if (!dest) return;

      const { bytes, count } = await generateAllChartsZip(analytics, selectedUser, isDark);
      await saveBinaryFile(dest, Array.from(bytes));
      setStatusMessage(`Exported all ${count} charts to ${dest}`);
    } catch (err) {
      setErrorMessage(`Failed to export plots ZIP: ${String(err)}`);
    }
  };

  const handleExportCsv = async () => {
    if (!activeChat) return;
    try {
      setErrorMessage(null);
      const dest = await save({
        defaultPath: `${activeChat.name}-messages.csv`,
        filters: [{ name: 'CSV File', extensions: ['csv'] }],
      });
      if (!dest) return;
      const rows = await exportChatCsv(activeChat.id, dest);
      setStatusMessage(`Exported ${rows.toLocaleString()} messages to ${dest}`);
    } catch (err) {
      setErrorMessage(`Failed to export CSV: ${String(err)}`);
    }
  };

  const handleExportJson = async () => {
    if (!activeChat || !analytics) return;
    try {
      setErrorMessage(null);
      const dest = await save({
        defaultPath: `${activeChat.name}-analytics.json`,
        filters: [{ name: 'JSON File', extensions: ['json'] }],
      });
      if (!dest) return;
      await saveTextFile(dest, JSON.stringify(analytics, null, 2));
      setStatusMessage(`Exported analytics JSON report to ${dest}`);
    } catch (err) {
      setErrorMessage(`Failed to export JSON: ${String(err)}`);
    }
  };

  const handleSearchWordFromCloud = (word: string) => {
    setExplorerQuery(word);
    setActiveTab('explorer');
  };

  return (
    <div className="flex h-screen w-screen overflow-hidden bg-[#090d12] text-slate-100">
      {isDragging && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm">
          <div className="rounded-2xl border-2 border-dashed border-emerald-400 bg-[#0f1620] px-12 py-10 text-center">
            <UploadCloud className="mx-auto h-12 w-12 text-emerald-400" />
            <p className="mt-3 text-lg font-semibold text-white">
              Drop WhatsApp .txt or .zip Export
            </p>
          </div>
        </div>
      )}

      <aside className="flex w-72 shrink-0 flex-col border-r border-slate-800/80 bg-[#0b1017]">
        <div className="border-b border-slate-800/80 p-4">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-400 ring-1 ring-emerald-500/30">
                <Zap className="h-5 w-5" />
              </div>
              <h1 className="text-base font-bold tracking-tight text-white">WA Pulse</h1>
            </div>
            <button
              onClick={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))}
              className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-800 bg-[#090d12] text-slate-400 transition hover:border-emerald-500/40 hover:text-emerald-400"
              title={isDark ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
            >
              {isDark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>
          </div>

          <button
            onClick={handleOpenDialog}
            disabled={loadingChat}
            className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 px-3 py-2 text-xs font-semibold text-white transition hover:bg-emerald-500 disabled:opacity-50"
          >
            <FolderOpen className="h-4 w-4" />
            {loadingChat ? 'Parsing Chat...' : 'Open Chat (.txt / .zip)'}
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-5">
          <div>
            <p className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              Workspace Chats ({chats.length})
            </p>
            {chats.length === 0 ? (
              <p className="rounded-lg border border-dashed border-slate-800 p-3 text-xs text-slate-500">
                No chats loaded yet.
              </p>
            ) : (
              <div className="space-y-1.5">
                {chats.map((c) => {
                  const isActive = c.id === activeChatId;
                  return (
                    <div
                      key={c.id}
                      onClick={() => {
                        setActiveChatId(c.id);
                        setSelectedUser('All');
                        setStartDate(c.minDate);
                        setEndDate(c.maxDate);
                      }}
                      className={`group flex cursor-pointer items-center justify-between rounded-lg border px-3 py-2 text-xs transition ${
                        isActive
                          ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-200'
                          : 'border-slate-800/70 bg-[#0f1620] text-slate-300 hover:border-slate-700'
                      }`}
                    >
                      <div className="min-w-0">
                        <p className="truncate font-medium">{c.name}</p>
                        <p className="text-[10px] text-slate-400">
                          {c.totalMessages.toLocaleString()} msgs · {c.parseTimeMs}ms
                        </p>
                      </div>
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          void handleRemoveChat(c.id);
                        }}
                        className="ml-2 hidden rounded p-1 text-slate-400 hover:text-rose-400 group-hover:block"
                        title="Remove chat"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {activeChat && (
            <>
              <div className="space-y-3 border-t border-slate-800/80 pt-4">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  Filters
                </p>

                <div>
                  <label className="mb-1 block text-xs text-slate-400">Participant</label>
                  <select
                    value={selectedUser}
                    onChange={(e) => setSelectedUser(e.target.value)}
                    className="w-full rounded-lg border border-slate-800 bg-[#090d12] px-2.5 py-1.5 text-xs text-slate-100 focus:border-emerald-500 focus:outline-none"
                  >
                    <option value="All">All Participants ({activeChat.users.length})</option>
                    {activeChat.users.map((u) => (
                      <option key={u} value={u}>
                        {u}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="mb-1 block text-[11px] text-slate-400">From</label>
                    <input
                      type="date"
                      value={startDate}
                      min={activeChat.minDate}
                      max={endDate || activeChat.maxDate}
                      onChange={(e) => setStartDate(e.target.value)}
                      className="w-full rounded-lg border border-slate-800 bg-[#090d12] px-2 py-1 text-[11px] text-slate-200"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] text-slate-400">To</label>
                    <input
                      type="date"
                      value={endDate}
                      min={startDate || activeChat.minDate}
                      max={activeChat.maxDate}
                      onChange={(e) => setEndDate(e.target.value)}
                      className="w-full rounded-lg border border-slate-800 bg-[#090d12] px-2 py-1 text-[11px] text-slate-200"
                    />
                  </div>
                </div>
              </div>

              <div className="space-y-2 border-t border-slate-800/80 pt-4">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  Exports
                </p>
                <button
                  onClick={handleDownloadPlotsZip}
                  className="flex w-full items-center gap-2 rounded-lg border border-slate-800 bg-[#0f1620] px-3 py-2 text-xs text-slate-200 hover:border-emerald-500/40 hover:text-emerald-300"
                >
                  <Download className="h-3.5 w-3.5 text-emerald-400" />
                  Download All Plots (.zip)
                </button>
                <button
                  onClick={handleExportCsv}
                  className="flex w-full items-center gap-2 rounded-lg border border-slate-800 bg-[#0f1620] px-3 py-2 text-xs text-slate-200 hover:border-sky-500/40 hover:text-sky-300"
                >
                  <FileSpreadsheet className="h-3.5 w-3.5 text-sky-400" />
                  Export Messages (.csv)
                </button>
                <button
                  onClick={handleExportJson}
                  className="flex w-full items-center gap-2 rounded-lg border border-slate-800 bg-[#0f1620] px-3 py-2 text-xs text-slate-200 hover:border-violet-500/40 hover:text-violet-300"
                >
                  <FileJson className="h-3.5 w-3.5 text-violet-400" />
                  Export Report (.json)
                </button>
              </div>
            </>
          )}
        </div>

        <div className="border-t border-slate-800/80 p-3">
          <div className="flex items-center gap-2.5 rounded-xl border border-emerald-500/20 bg-emerald-500/5 px-3 py-2">
            <ShieldCheck className="h-4 w-4 shrink-0 text-emerald-400" />
            <div className="min-w-0">
              <p className="text-[11px] font-semibold text-slate-200">100% Local &amp; Offline</p>
              <p className="text-[10px] text-slate-400">Private · Zero telemetry</p>
            </div>
          </div>
        </div>
      </aside>

      <main className="flex flex-1 flex-col overflow-hidden">
        {activeChat && (
          <header className="flex items-center justify-between border-b border-slate-800/80 bg-[#0b1017] px-6 py-2.5">
            <nav className="flex items-center gap-1 overflow-x-auto">
              {TABS.map((t) => {
                const active = activeTab === t.id;
                return (
                  <button
                    key={t.id}
                    onClick={() => setActiveTab(t.id)}
                    className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                      active
                        ? 'bg-emerald-500/15 text-emerald-300 ring-1 ring-emerald-500/30'
                        : 'text-slate-400 hover:bg-slate-800/50 hover:text-slate-200'
                    }`}
                  >
                    {t.icon}
                    {t.label}
                  </button>
                );
              })}
            </nav>
            {loadingAnalytics && (
              <span className="ml-3 text-xs text-emerald-400">Updating...</span>
            )}
          </header>
        )}

        {(statusMessage || errorMessage) && (
          <div className="px-6 pt-3">
            {statusMessage && (
              <div className="flex items-center justify-between rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-300">
                <span>{statusMessage}</span>
                <button onClick={() => setStatusMessage(null)}>
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            )}
            {errorMessage && (
              <div className="mt-2 flex items-center justify-between rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-300">
                <span>{errorMessage}</span>
                <button onClick={() => setErrorMessage(null)}>
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            )}
          </div>
        )}

        <div className="flex-1 overflow-y-auto p-6">
          {!activeChat ? (
            <div className="mx-auto mt-16 max-w-xl rounded-2xl border border-slate-800/80 bg-[#0f1620] p-10 text-center shadow-2xl">
              <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-500/15 text-emerald-400 ring-1 ring-emerald-500/30">
                <UploadCloud className="h-7 w-7" />
              </div>
              <h2 className="mt-5 text-2xl font-bold text-white">
                Analyze Hundreds of Thousands of Messages in Milliseconds
              </h2>
              <p className="mt-2 text-sm text-slate-400">
                Drop a WhatsApp <code className="text-emerald-300">.txt</code> or{' '}
                <code className="text-emerald-300">.zip</code> export anywhere in this window, or
                click below to browse.
              </p>
              <p className="mt-4 rounded-lg border border-slate-800 bg-[#090d12] px-4 py-2.5 text-xs text-slate-400">
                WhatsApp → Chat → Three dots → More → Export chat → Without media
              </p>
              <button
                onClick={handleOpenDialog}
                className="mt-6 inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-emerald-500"
              >
                <FolderOpen className="h-4 w-4" />
                Select Chat File
              </button>
            </div>
          ) : (
            analytics && (
              <>
                {activeTab === 'overview' && (
                  <OverviewTab
                    data={analytics}
                    selectedUser={selectedUser}
                    isDark={isDark}
                    onRegisterExport={registerExport}
                  />
                )}
                {activeTab === 'activity' && (
                  <ActivityTab
                    data={analytics}
                    isDark={isDark}
                    onRegisterExport={registerExport}
                  />
                )}
                {activeTab === 'words' && (
                  <WordsEmojisTab
                    data={analytics}
                    isDark={isDark}
                    customStopWords={customStopWords}
                    includeDefaultStopWords={includeDefaultStopWords}
                    onToggleDefaultStopWords={setIncludeDefaultStopWords}
                    onAddStopWord={(w) =>
                      setCustomStopWords((prev) => (prev.includes(w) ? prev : [...prev, w]))
                    }
                    onRemoveStopWord={(w) =>
                      setCustomStopWords((prev) => prev.filter((x) => x !== w))
                    }
                    onSearchWord={handleSearchWordFromCloud}
                    onRegisterExport={registerExport}
                  />
                )}
                {activeTab === 'sentiment' && (
                  <SentimentTab
                    chatId={activeChat.id}
                    data={analytics}
                    selectedUser={selectedUser}
                    isDark={isDark}
                    sentimentMode={sentimentMode}
                    onChangeSentimentMode={setSentimentMode}
                    onRefreshAnalytics={() => setAnalyticsVersion((v) => v + 1)}
                    onRegisterExport={registerExport}
                  />
                )}
                {activeTab === 'dynamics' && (
                  <DynamicsTab
                    data={analytics}
                    isDark={isDark}
                    onRegisterExport={registerExport}
                  />
                )}
                {activeTab === 'explorer' && (
                  <ExplorerTab
                    chatId={activeChat.id}
                    selectedUser={selectedUser}
                    startDate={startDate}
                    endDate={endDate}
                    initialQuery={explorerQuery}
                  />
                )}
                {activeTab === 'compare' && (
                  <CompareTab
                    chatId={activeChat.id}
                    users={activeChat.users}
                    startDate={startDate}
                    endDate={endDate}
                    isDark={isDark}
                  />
                )}
                {activeTab === 'wrapped' && (
                  <WrappedTab
                    chatName={activeChat.name}
                    wrapped={analytics.wrapped}
                    isDark={isDark}
                  />
                )}
              </>
            )
          )}
        </div>
      </main>
    </div>
  );
}

export default App;
