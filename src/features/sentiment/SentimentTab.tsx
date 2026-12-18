import { useEffect, useMemo, useState } from 'react';
import { listen } from '@tauri-apps/api/event';
import { Cpu, Download, Flame, HeartHandshake, Scale, Sparkles, Zap } from 'lucide-react';
import type { EChartsOption } from 'echarts';
import type {
  AiModelStatus,
  AiRunResult,
  AnalyticsResponse,
  SentimentMode,
  UserSentiment,
} from '../../types/analytics';
import {
  downloadAiModel,
  fetchAiModelStatus,
  runAiSentiment,
} from '../../services/tauriApi';
import { EChartBox } from '../../components/atoms/EChartBox';
import { getChartTheme } from '../../utils/chartTheme';

interface SentimentTabProps {
  chatId: string;
  data: AnalyticsResponse;
  selectedUser: string;
  isDark: boolean;
  sentimentMode: SentimentMode;
  onChangeSentimentMode: (mode: SentimentMode) => void;
  onRefreshAnalytics: () => void;
  onRegisterExport: (key: string, getter: () => string | null) => void;
}

interface DownloadProgress {
  stage: string;
  downloadedBytes: number;
  totalBytes: number | null;
  percent: number;
}

interface InferenceProgress {
  processed: number;
  total: number;
  percent: number;
  provider: string;
}

function formatProviderName(raw: string): string {
  if (raw.includes('DirectML')) return 'Graphics Card (GPU)';
  if (raw.includes('Lexicon')) return 'Quick Mode (CPU)';
  return 'Processor (CPU)';
}

function getUserShare(u: UserSentiment, kind: 'positive' | 'neutral' | 'negative'): number {
  const total = u.positive + u.neutral + u.negative;
  if (total === 0) return 0;
  return (u[kind] / total) * 100;
}

export function SentimentTab({
  chatId,
  data,
  selectedUser,
  isDark,
  sentimentMode,
  onChangeSentimentMode,
  onRefreshAnalytics,
  onRegisterExport,
}: SentimentTabProps) {
  const { sentiment } = data;
  const ct = getChartTheme(isDark);

  const [modelStatus, setModelStatus] = useState<AiModelStatus | null>(null);
  const [downloading, setDownloading] = useState(false);
  const [dlProgress, setDlProgress] = useState<DownloadProgress | null>(null);
  const [runningAi, setRunningAi] = useState(false);
  const [infProgress, setInfProgress] = useState<InferenceProgress | null>(null);
  const [lastRun, setLastRun] = useState<AiRunResult | null>(null);
  const [aiError, setAiError] = useState<string | null>(null);

  useEffect(() => {
    fetchAiModelStatus().then(setModelStatus).catch(() => {});

    let unlistenDl: (() => void) | undefined;
    let unlistenInf: (() => void) | undefined;

    listen<DownloadProgress>('ai-download-progress', (e) => {
      setDlProgress(e.payload);
    }).then((fn) => {
      unlistenDl = fn;
    });

    listen<InferenceProgress>('ai-sentiment-progress', (e) => {
      setInfProgress(e.payload);
    }).then((fn) => {
      unlistenInf = fn;
    });

    return () => {
      if (unlistenDl) unlistenDl();
      if (unlistenInf) unlistenInf();
    };
  }, []);

  const handleDownloadModel = async () => {
    setDownloading(true);
    setAiError(null);
    setDlProgress({ stage: 'Starting download...', downloadedBytes: 0, totalBytes: null, percent: 0 });
    try {
      const status = await downloadAiModel();
      setModelStatus(status);
    } catch (err) {
      setAiError(String(err));
    } finally {
      setDownloading(false);
    }
  };

  const handleSelectMode = async (mode: SentimentMode) => {
    setAiError(null);
    if (mode !== 'lexicon' && !modelStatus?.installed) {
      setAiError('Download Smart AI first to enable Balanced AI or Deep AI mode.');
      return;
    }

    setRunningAi(true);
    setInfProgress(null);
    try {
      const res = await runAiSentiment(chatId, mode);
      setLastRun(res);
      onChangeSentimentMode(mode);
      onRefreshAnalytics();
    } catch (err) {
      setAiError(String(err));
    } finally {
      setRunningAi(false);
    }
  };

  const mostPosStats = sentiment.userBreakdown.find(
    (u) => u.user === sentiment.mostPositiveUser
  );
  const mostNegStats = sentiment.userBreakdown.find(
    (u) => u.user === sentiment.mostNegativeUser
  );
  const mostNeuStats = sentiment.userBreakdown.find(
    (u) => u.user === sentiment.mostNeutralUser
  );

  const donutOption = useMemo<EChartsOption>(() => ({
    backgroundColor: 'transparent',
    tooltip: {
      trigger: 'item',
      ...ct.tooltip,
      formatter: '{b}: {c} ({d}%)',
    },
    legend: {
      bottom: 0,
      textStyle: { color: ct.legendText },
    },
    series: [
      {
        name: 'Sentiment',
        type: 'pie',
        radius: ['48%', '74%'],
        center: ['50%', '45%'],
        itemStyle: { borderRadius: 6, borderColor: ct.pieBorder, borderWidth: 3 },
        label: { show: true, color: ct.pieLabel, formatter: '{d}%' },
        data: [
          { value: sentiment.positive, name: 'Positive', itemStyle: { color: '#25D366' } },
          { value: sentiment.neutral, name: 'Neutral', itemStyle: { color: '#64748b' } },
          { value: sentiment.negative, name: 'Negative', itemStyle: { color: '#f43f5e' } },
        ],
      },
    ],
  }), [sentiment, ct]);

  const trendOption = useMemo<EChartsOption>(() => ({
    backgroundColor: 'transparent',
    tooltip: { trigger: 'axis', ...ct.tooltip },
    grid: { left: 16, right: 16, top: 20, bottom: 28, containLabel: true },
    xAxis: {
      type: 'category',
      data: sentiment.monthlyTrend.map((m) => m.month),
      axisLabel: { color: ct.axisLabel },
      axisLine: { lineStyle: { color: ct.axisLine } },
    },
    yAxis: {
      type: 'value',
      axisLabel: { color: ct.axisLabel },
      splitLine: { lineStyle: { color: ct.splitLine, type: 'dashed' } },
    },
    series: [
      {
        name: 'Avg Mood Score',
        type: 'line',
        smooth: true,
        data: sentiment.monthlyTrend.map((m) => Number(m.avgScore.toFixed(3))),
        lineStyle: { color: '#38bdf8', width: 2.5 },
        itemStyle: { color: '#38bdf8' },
      },
    ],
  }), [sentiment.monthlyTrend, ct]);

  return (
    <div className="space-y-6">
      <div className="rounded-xl border border-slate-800/80 bg-[#0f1620] p-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-emerald-400" />
              <h3 className="text-sm font-semibold text-slate-100">Sentiment Analysis Mode</h3>
            </div>
            <p className="mt-1 text-xs text-slate-400">
              Choose how the app reads the mood and tone of your messages.
            </p>
          </div>

          {modelStatus && !modelStatus.installed && (
            <button
              onClick={handleDownloadModel}
              disabled={downloading}
              className="inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-500 disabled:opacity-50"
            >
              <Download className="h-3.5 w-3.5" />
              {downloading ? 'Downloading Smart AI...' : 'Download Smart AI (~297 MB)'}
            </button>
          )}
          {modelStatus?.installed && (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 text-[11px] font-medium text-emerald-300">
              <Cpu className="h-3.5 w-3.5" />
              Smart AI Ready ({modelStatus.modelSizeMb.toFixed(0)} MB)
            </span>
          )}
        </div>

        <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-3">
          <button
            onClick={() => handleSelectMode('lexicon')}
            disabled={runningAi || downloading}
            className={`rounded-xl border p-3.5 text-left transition ${
              sentimentMode === 'lexicon'
                ? 'border-emerald-500/50 bg-emerald-500/10'
                : 'border-slate-800 bg-[#090d12] hover:border-slate-700'
            }`}
          >
            <div className="flex items-center gap-2 text-xs font-semibold text-slate-100">
              <Zap className="h-3.5 w-3.5 text-emerald-400" />
              Quick Mode
            </div>
            <p className="mt-1 text-[11px] text-slate-400">
              Instant results using built-in word and emoji lists (English &amp; Spanish). Great for a fast overview.
            </p>
          </button>

          <button
            onClick={() => handleSelectMode('hybrid')}
            disabled={runningAi || downloading || !modelStatus?.installed}
            className={`rounded-xl border p-3.5 text-left transition disabled:opacity-50 ${
              sentimentMode === 'hybrid'
                ? 'border-sky-500/50 bg-sky-500/10'
                : 'border-slate-800 bg-[#090d12] hover:border-slate-700'
            }`}
          >
            <div className="flex items-center gap-2 text-xs font-semibold text-slate-100">
              <Sparkles className="h-3.5 w-3.5 text-sky-400" />
              Balanced AI (Recommended)
            </div>
            <p className="mt-1 text-[11px] text-slate-400">
              Checks obvious messages instantly and uses Smart AI for tricky or mixed ones. Much faster with great accuracy.
            </p>
          </button>

          <button
            onClick={() => handleSelectMode('aiFull')}
            disabled={runningAi || downloading || !modelStatus?.installed}
            className={`rounded-xl border p-3.5 text-left transition disabled:opacity-50 ${
              sentimentMode === 'aiFull'
                ? 'border-violet-500/50 bg-violet-500/10'
                : 'border-slate-800 bg-[#090d12] hover:border-slate-700'
            }`}
          >
            <div className="flex items-center gap-2 text-xs font-semibold text-slate-100">
              <Cpu className="h-3.5 w-3.5 text-violet-400" />
              Deep AI
            </div>
            <p className="mt-1 text-[11px] text-slate-400">
              Uses Smart AI on every single message in any language. Best accuracy for slang, sarcasm, and nuances.
            </p>
          </button>
        </div>

        {downloading && dlProgress && (
          <div className="mt-4 space-y-1.5">
            <div className="flex justify-between text-xs text-slate-300">
              <span>Downloading {dlProgress.stage}</span>
              <span>
                {(dlProgress.downloadedBytes / (1024 * 1024)).toFixed(1)} MB
                {dlProgress.totalBytes
                  ? ` / ${(dlProgress.totalBytes / (1024 * 1024)).toFixed(1)} MB (${dlProgress.percent.toFixed(0)}%)`
                  : ''}
              </span>
            </div>
            <div className="h-2 w-full overflow-hidden rounded-full bg-slate-800">
              <div
                className="h-full bg-emerald-500 transition-all duration-150"
                style={{ width: `${Math.min(100, dlProgress.percent)}%` }}
              />
            </div>
          </div>
        )}

        {runningAi && (
          <div className="mt-4 space-y-1.5">
            <div className="flex justify-between text-xs text-slate-300">
              <span>
                Analyzing with {formatProviderName(infProgress?.provider ?? 'DirectML')}...
              </span>
              {infProgress && (
                <span>
                  {infProgress.processed.toLocaleString()} / {infProgress.total.toLocaleString()} (
                  {infProgress.percent.toFixed(0)}%)
                </span>
              )}
            </div>
            <div className="h-2 w-full overflow-hidden rounded-full bg-slate-800">
              <div
                className="h-full bg-sky-500 transition-all duration-150"
                style={{ width: `${Math.min(100, infProgress?.percent ?? 10)}%` }}
              />
            </div>
          </div>
        )}

        {lastRun && !runningAi && (
          <p className="mt-3 text-xs text-emerald-400">
            Analyzed {lastRun.messagesScored.toLocaleString()} / {lastRun.totalEligible.toLocaleString()} messages in{' '}
            {(lastRun.elapsedMs / 1000).toFixed(2)}s using {formatProviderName(lastRun.executionProvider)}.
          </p>
        )}

        {aiError && <p className="mt-3 text-xs text-rose-400">{aiError}</p>}
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="rounded-xl border border-slate-800/80 bg-[#0f1620] p-5">
          <h3 className="text-sm font-semibold text-slate-100">Sentiment Distribution</h3>
          <p className="mb-2 text-xs text-slate-400">
            Overall mood score: {sentiment.avgCompound >= 0 ? '+' : ''}
            {sentiment.avgCompound.toFixed(3)} (from -1.0 negative to +1.0 positive)
          </p>
          <EChartBox
            option={donutOption}
            height={290}
            chartKey="SentimentAnalysis"
            isDark={isDark}
            onRegisterExport={onRegisterExport}
          />
        </div>

        <div className="rounded-xl border border-slate-800/80 bg-[#0f1620] p-5">
          <h3 className="text-sm font-semibold text-slate-100">Monthly Sentiment Trend</h3>
          <p className="mb-2 text-xs text-slate-400">How the emotional tone evolved over time</p>
          <EChartBox
            option={trendOption}
            height={290}
            chartKey="SentimentTrend"
            isDark={isDark}
            onRegisterExport={onRegisterExport}
          />
        </div>
      </div>

      {selectedUser === 'All' && (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          <div className="rounded-xl border border-emerald-500/20 bg-emerald-500/5 p-4">
            <div className="flex items-center gap-2 text-xs font-medium text-emerald-400">
              <HeartHandshake className="h-4 w-4" /> Highest Avg Mood Score
            </div>
            <p className="mt-2 text-lg font-bold text-slate-100">
              {sentiment.mostPositiveUser ?? 'N/A'}
            </p>
            {mostPosStats && (
              <p className="mt-1 text-xs text-slate-400">
                Avg: {mostPosStats.avgScore >= 0 ? '+' : ''}
                {mostPosStats.avgScore.toFixed(3)} · {getUserShare(mostPosStats, 'positive').toFixed(1)}% positive
              </p>
            )}
          </div>

          <div className="rounded-xl border border-rose-500/20 bg-rose-500/5 p-4">
            <div className="flex items-center gap-2 text-xs font-medium text-rose-400">
              <Flame className="h-4 w-4" /> Lowest Avg Mood Score
            </div>
            <p className="mt-2 text-lg font-bold text-slate-100">
              {sentiment.mostNegativeUser ?? 'N/A'}
            </p>
            {mostNegStats && (
              <p className="mt-1 text-xs text-slate-400">
                Avg: {mostNegStats.avgScore >= 0 ? '+' : ''}
                {mostNegStats.avgScore.toFixed(3)} · {getUserShare(mostNegStats, 'negative').toFixed(1)}% negative
              </p>
            )}
          </div>

          <div className="rounded-xl border border-slate-700 bg-slate-800/30 p-4">
            <div className="flex items-center gap-2 text-xs font-medium text-slate-300">
              <Scale className="h-4 w-4" /> Most Neutral Messages
            </div>
            <p className="mt-2 text-lg font-bold text-slate-100">
              {sentiment.mostNeutralUser ?? 'N/A'}
            </p>
            {mostNeuStats && (
              <p className="mt-1 text-xs text-slate-400">
                {getUserShare(mostNeuStats, 'neutral').toFixed(1)}% neutral ({mostNeuStats.neutral.toLocaleString()} msgs)
              </p>
            )}
          </div>
        </div>
      )}

      <div className="rounded-xl border border-slate-800/80 bg-[#0f1620] p-5">
        <h3 className="mb-3 text-sm font-semibold text-slate-100">Per-User Sentiment Breakdown</h3>
        <div className="overflow-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-800 text-slate-400">
              <tr>
                <th className="py-2 pr-4 font-medium">User</th>
                <th className="py-2 px-3 text-right font-medium">Avg Score</th>
                <th className="py-2 px-3 text-right font-medium text-emerald-400">Positive</th>
                <th className="py-2 px-3 text-right font-medium text-slate-400">Neutral</th>
                <th className="py-2 pl-3 text-right font-medium text-rose-400">Negative</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60">
              {sentiment.userBreakdown.map((u) => (
                <tr key={u.user} className="hover:bg-slate-800/30">
                  <td className="py-2 pr-4 font-medium text-slate-200">{u.user}</td>
                  <td className="py-2 px-3 text-right font-mono text-slate-300">
                    {u.avgScore >= 0 ? '+' : ''}
                    {u.avgScore.toFixed(3)}
                  </td>
                  <td className="py-2 px-3 text-right text-emerald-400">
                    {u.positive.toLocaleString()}{' '}
                    <span className="text-[10px] text-slate-400">
                      ({getUserShare(u, 'positive').toFixed(1)}%)
                    </span>
                  </td>
                  <td className="py-2 px-3 text-right text-slate-400">
                    {u.neutral.toLocaleString()}{' '}
                    <span className="text-[10px]">
                      ({getUserShare(u, 'neutral').toFixed(1)}%)
                    </span>
                  </td>
                  <td className="py-2 pl-3 text-right text-rose-400">
                    {u.negative.toLocaleString()}{' '}
                    <span className="text-[10px] text-slate-400">
                      ({getUserShare(u, 'negative').toFixed(1)}%)
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
