import { useMemo, useState } from 'react';
import { Plus, X } from 'lucide-react';
import type { EChartsOption } from 'echarts';
import type { AnalyticsResponse } from '../../types/analytics';
import { EChartBox } from '../../components/atoms/EChartBox';
import { WordCloudCanvas } from '../../components/atoms/WordCloudCanvas';
import { getChartTheme } from '../../utils/chartTheme';

interface WordsEmojisTabProps {
  data: AnalyticsResponse;
  isDark: boolean;
  customStopWords: string[];
  includeDefaultStopWords: boolean;
  onToggleDefaultStopWords: (val: boolean) => void;
  onAddStopWord: (word: string) => void;
  onRemoveStopWord: (word: string) => void;
  onSearchWord: (word: string) => void;
  onRegisterExport: (key: string, getter: () => string | null) => void;
}

export function WordsEmojisTab({
  data,
  isDark,
  customStopWords,
  includeDefaultStopWords,
  onToggleDefaultStopWords,
  onAddStopWord,
  onRemoveStopWord,
  onSearchWord,
  onRegisterExport,
}: WordsEmojisTabProps) {
  const [newWord, setNewWord] = useState('');
  const ct = getChartTheme(isDark);

  const emojiBarOption = useMemo<EChartsOption>(() => {
    const top = data.emojiStats.slice(0, 12);
    return {
      backgroundColor: 'transparent',
      tooltip: { trigger: 'axis', ...ct.tooltip },
      grid: { left: 16, right: 16, top: 20, bottom: 28, containLabel: true },
      xAxis: {
        type: 'category',
        data: top.map((e) => e.emoji),
        axisLabel: { fontSize: 18 },
        axisLine: { lineStyle: { color: ct.axisLine } },
      },
      yAxis: {
        type: 'value',
        axisLabel: { color: ct.axisLabel },
        splitLine: { lineStyle: { color: ct.splitLine, type: 'dashed' } },
      },
      series: [
        {
          name: 'Frequency',
          type: 'bar',
          data: top.map((e) => e.frequency),
          itemStyle: { color: '#25D366', borderRadius: [6, 6, 0, 0] },
        },
      ],
    };
  }, [data.emojiStats, ct]);

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = newWord.trim().toLowerCase();
    if (!cleaned) return;
    onAddStopWord(cleaned);
    setNewWord('');
  };

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
        <div className="xl:col-span-2 rounded-xl border border-slate-800/80 bg-[#0f1620] p-5">
          <div className="mb-3 flex items-center justify-between">
            <div>
              <h3 className="text-sm font-semibold text-slate-100">Interactive Word Cloud</h3>
              <p className="text-xs text-slate-400">
                Click any word to search messages containing it
              </p>
            </div>
          </div>
          <WordCloudCanvas
            words={data.wordCloud}
            isDark={isDark}
            onWordClick={onSearchWord}
            onRegisterExport={onRegisterExport}
          />
        </div>

        <div className="rounded-xl border border-slate-800/80 bg-[#0f1620] p-5 flex flex-col">
          <h3 className="text-sm font-semibold text-slate-100">Most Common Words</h3>
          <p className="mb-3 text-xs text-slate-400">Top {data.wordCloud.length} filtered tokens</p>
          <div className="max-h-[340px] flex-1 overflow-auto">
            <table className="w-full text-left text-xs">
              <thead className="sticky top-0 bg-[#0f1620] text-slate-400">
                <tr className="border-b border-slate-800">
                  <th className="py-2 font-medium">#</th>
                  <th className="py-2 font-medium">Word</th>
                  <th className="py-2 text-right font-medium">Count</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60">
                {data.wordCloud.slice(0, 40).map((w, idx) => (
                  <tr
                    key={w.word}
                    onClick={() => onSearchWord(w.word)}
                    className="cursor-pointer hover:bg-slate-800/40"
                  >
                    <td className="py-1.5 text-slate-500">{idx + 1}</td>
                    <td className="py-1.5 font-medium text-emerald-300">{w.word}</td>
                    <td className="py-1.5 text-right text-slate-300">
                      {w.frequency.toLocaleString()}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      <div className="rounded-xl border border-slate-800/80 bg-[#0f1620] p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-semibold text-slate-100">Stop Words Filter</h3>
            <p className="text-xs text-slate-400">
              Built-in stop words cover English and Spanish, and you can add your own custom words in any language.
            </p>
          </div>
          <label className="inline-flex cursor-pointer items-center gap-2 text-xs text-slate-300">
            <input
              type="checkbox"
              checked={includeDefaultStopWords}
              onChange={(e) => onToggleDefaultStopWords(e.target.checked)}
              className="h-4 w-4 rounded border-slate-700 bg-slate-900 accent-emerald-500"
            />
            Include built-in stop words
          </label>
        </div>

        <form onSubmit={handleAdd} className="mt-3 flex gap-2">
          <input
            type="text"
            value={newWord}
            onChange={(e) => setNewWord(e.target.value)}
            placeholder="Add custom stop word in any language (e.g., ok, jajaja, merci, それ)..."
            className="flex-1 rounded-lg border border-slate-800 bg-[#090d12] px-3 py-1.5 text-xs text-slate-100 placeholder-slate-500 focus:border-emerald-500 focus:outline-none"
          />
          <button
            type="submit"
            className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-emerald-500"
          >
            <Plus className="h-3.5 w-3.5" />
            Exclude
          </button>
        </form>

        {customStopWords.length > 0 && (
          <div className="mt-3 flex flex-wrap gap-1.5">
            {customStopWords.map((w) => (
              <span
                key={w}
                className="inline-flex items-center gap-1 rounded-full border border-slate-700 bg-slate-800/70 px-2.5 py-0.5 text-xs text-slate-200"
              >
                {w}
                <button
                  onClick={() => onRemoveStopWord(w)}
                  className="text-slate-400 hover:text-rose-400"
                >
                  <X className="h-3 w-3" />
                </button>
              </span>
            ))}
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
        <div className="rounded-xl border border-slate-800/80 bg-[#0f1620] p-5">
          <h3 className="text-sm font-semibold text-slate-100">Emoji Usage Analysis</h3>
          <p className="mb-3 text-xs text-slate-400">Top 12 most frequently shared emojis</p>
          {data.emojiStats.length > 0 ? (
            <EChartBox
              option={emojiBarOption}
              height={280}
              chartKey="EmojiUsageAnalysis"
              isDark={isDark}
              onRegisterExport={onRegisterExport}
            />
          ) : (
            <div className="py-12 text-center text-xs text-slate-500">
              No emojis have been shared in this selection.
            </div>
          )}
        </div>

        <div className="rounded-xl border border-slate-800/80 bg-[#0f1620] p-5">
          <h3 className="text-sm font-semibold text-slate-100">Emoji Frequency Table</h3>
          <p className="mb-3 text-xs text-slate-400">Unicode emoji breakdown with share %</p>
          <div className="max-h-[280px] overflow-auto">
            <table className="w-full text-left text-xs">
              <thead className="sticky top-0 bg-[#0f1620] text-slate-400">
                <tr className="border-b border-slate-800">
                  <th className="py-2 font-medium">Emoji</th>
                  <th className="py-2 font-medium">Name</th>
                  <th className="py-2 text-right font-medium">Count</th>
                  <th className="py-2 text-right font-medium">Share</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60">
                {data.emojiStats.map((e) => (
                  <tr key={e.emoji} className="hover:bg-slate-800/30">
                    <td className="py-1.5 text-lg">{e.emoji}</td>
                    <td className="py-1.5 capitalize text-slate-300">{e.name}</td>
                    <td className="py-1.5 text-right font-medium text-slate-200">
                      {e.frequency.toLocaleString()}
                    </td>
                    <td className="py-1.5 text-right text-emerald-400">
                      {e.percentage.toFixed(1)}%
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
