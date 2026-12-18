import { useEffect, useState } from 'react';
import { Search, Image, Link2, Regex, ChevronLeft, ChevronRight, Zap } from 'lucide-react';
import type { SearchResponse } from '../../types/analytics';
import { searchChatMessages } from '../../services/tauriApi';

interface ExplorerTabProps {
  chatId: string;
  selectedUser: string;
  startDate: string;
  endDate: string;
  initialQuery?: string;
}

const PAGE_SIZE = 60;

export function ExplorerTab({
  chatId,
  selectedUser,
  startDate,
  endDate,
  initialQuery = '',
}: ExplorerTabProps) {
  const [query, setQuery] = useState(initialQuery);
  const [useRegex, setUseRegex] = useState(false);
  const [onlyMedia, setOnlyMedia] = useState(false);
  const [onlyLinks, setOnlyLinks] = useState(false);
  const [offset, setOffset] = useState(0);
  const [result, setResult] = useState<SearchResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (initialQuery) {
      setQuery(initialQuery);
      setOffset(0);
    }
  }, [initialQuery]);

  useEffect(() => {
    let active = true;
    const timer = setTimeout(async () => {
      setLoading(true);
      setError(null);
      try {
        const res = await searchChatMessages({
          chatId,
          query,
          useRegex,
          selectedUser: selectedUser === 'All' ? null : selectedUser,
          startDate: startDate || null,
          endDate: endDate || null,
          onlyMedia,
          onlyLinks,
          offset,
          limit: PAGE_SIZE,
        });
        if (active) setResult(res);
      } catch (err) {
        if (active) setError(String(err));
      } finally {
        if (active) setLoading(false);
      }
    }, 120);

    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [chatId, query, useRegex, selectedUser, startDate, endDate, onlyMedia, onlyLinks, offset]);

  const total = result?.totalMatches ?? 0;
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const currentPage = Math.floor(offset / PAGE_SIZE) + 1;

  return (
    <div className="space-y-4">
      <div className="rounded-xl border border-slate-800/80 bg-[#0f1620] p-4">
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative min-w-[240px] flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setOffset(0);
              }}
              placeholder="Search messages (instant parallel scan)..."
              className="w-full rounded-lg border border-slate-800 bg-[#090d12] py-2 pl-9 pr-3 text-sm text-slate-100 placeholder-slate-500 focus:border-emerald-500 focus:outline-none"
            />
          </div>

          <button
            onClick={() => {
              setUseRegex((v) => !v);
              setOffset(0);
            }}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-medium transition ${
              useRegex
                ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300'
                : 'border-slate-800 bg-[#090d12] text-slate-400 hover:text-slate-200'
            }`}
          >
            <Regex className="h-3.5 w-3.5" /> Regex
          </button>

          <button
            onClick={() => {
              setOnlyMedia((v) => !v);
              setOffset(0);
            }}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-medium transition ${
              onlyMedia
                ? 'border-amber-500/40 bg-amber-500/15 text-amber-300'
                : 'border-slate-800 bg-[#090d12] text-slate-400 hover:text-slate-200'
            }`}
          >
            <Image className="h-3.5 w-3.5" /> Media
          </button>

          <button
            onClick={() => {
              setOnlyLinks((v) => !v);
              setOffset(0);
            }}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-medium transition ${
              onlyLinks
                ? 'border-sky-500/40 bg-sky-500/15 text-sky-300'
                : 'border-slate-800 bg-[#090d12] text-slate-400 hover:text-slate-200'
            }`}
          >
            <Link2 className="h-3.5 w-3.5" /> Links
          </button>
        </div>

        <div className="mt-3 flex items-center justify-between text-xs text-slate-400">
          <span>
            {loading ? 'Searching...' : `${total.toLocaleString()} matching messages`}
          </span>
          {result && (
            <span className="inline-flex items-center gap-1 text-emerald-400">
              <Zap className="h-3 w-3" /> {result.searchTimeMs} ms
            </span>
          )}
        </div>
        {error && <p className="mt-2 text-xs text-rose-400">{error}</p>}
      </div>

      <div className="space-y-2.5 rounded-xl border border-slate-800/80 bg-[#0b1118] p-4 max-h-[540px] overflow-auto">
        {result && result.messages.length === 0 ? (
          <div className="py-12 text-center text-sm text-slate-500">
            No messages match your current filters.
          </div>
        ) : (
          result?.messages.map((m) => (
            <div
              key={m.id}
              className="rounded-xl border border-slate-800/70 bg-[#111923] px-4 py-2.5"
            >
              <div className="mb-1 flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="font-semibold text-emerald-400">{m.user}</span>
                <div className="flex items-center gap-2 text-slate-400">
                  {m.sentiment > 0.05 && (
                    <span className="rounded bg-emerald-500/15 px-1.5 py-0.5 text-[10px] text-emerald-300">
                      +{m.sentiment.toFixed(2)}
                    </span>
                  )}
                  {m.sentiment < -0.05 && (
                    <span className="rounded bg-rose-500/15 px-1.5 py-0.5 text-[10px] text-rose-300">
                      {m.sentiment.toFixed(2)}
                    </span>
                  )}
                  <span>
                    {m.date} · {m.time}
                  </span>
                </div>
              </div>
              <p
                className={`whitespace-pre-wrap text-sm leading-relaxed ${
                  m.isMedia || m.isDeleted ? 'italic text-slate-400' : 'text-slate-200'
                }`}
              >
                {m.text}
              </p>
            </div>
          ))
        )}
      </div>

      {total > PAGE_SIZE && (
        <div className="flex items-center justify-between rounded-xl border border-slate-800/80 bg-[#0f1620] px-4 py-2.5 text-xs text-slate-300">
          <span>
            Page {currentPage} of {totalPages}
          </span>
          <div className="flex items-center gap-2">
            <button
              disabled={offset === 0}
              onClick={() => setOffset((o) => Math.max(0, o - PAGE_SIZE))}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-700 px-2.5 py-1 disabled:opacity-40 hover:bg-slate-800"
            >
              <ChevronLeft className="h-3.5 w-3.5" /> Prev
            </button>
            <button
              disabled={offset + PAGE_SIZE >= total}
              onClick={() => setOffset((o) => o + PAGE_SIZE)}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-700 px-2.5 py-1 disabled:opacity-40 hover:bg-slate-800"
            >
              Next <ChevronRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
