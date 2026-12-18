import { useMemo } from 'react';
import {
  MessageSquare,
  Type,
  AlignLeft,
  Image,
  Link2,
  Smile,
  CalendarDays,
  Trash2,
  Zap,
} from 'lucide-react';
import type { EChartsOption } from 'echarts';
import type { AnalyticsResponse } from '../../types/analytics';
import { StatCard } from '../../components/atoms/StatCard';
import { EChartBox } from '../../components/atoms/EChartBox';
import { getChartTheme } from '../../utils/chartTheme';

interface OverviewTabProps {
  data: AnalyticsResponse;
  selectedUser: string;
  isDark: boolean;
  onRegisterExport: (key: string, getter: () => string | null) => void;
}

export function OverviewTab({
  data,
  selectedUser,
  isDark,
  onRegisterExport,
}: OverviewTabProps) {
  const { topStats, userContributions, taggedUsers } = data;
  const ct = getChartTheme(isDark);

  const topUsersOption = useMemo<EChartsOption>(() => {
    const top = userContributions.slice(0, 12);
    return {
      backgroundColor: 'transparent',
      tooltip: { trigger: 'axis', ...ct.tooltip },
      grid: { left: 16, right: 16, top: 24, bottom: 48, containLabel: true },
      xAxis: {
        type: 'category',
        data: top.map((u) => u.user),
        axisLabel: { color: ct.axisLabel, rotate: top.length > 5 ? 25 : 0 },
        axisLine: { lineStyle: { color: ct.axisLine } },
      },
      yAxis: {
        type: 'value',
        axisLabel: { color: ct.axisLabel },
        splitLine: { lineStyle: { color: ct.splitLine, type: 'dashed' } },
      },
      series: [
        {
          name: 'Messages',
          type: 'bar',
          data: top.map((u) => u.messageCount),
          itemStyle: {
            color: '#25D366',
            borderRadius: [6, 6, 0, 0],
          },
          emphasis: { itemStyle: { color: '#34d399' } },
        },
      ],
    };
  }, [userContributions, ct]);

  const taggedOption = useMemo<EChartsOption>(() => {
    const top = [...taggedUsers].slice(0, 12).reverse();
    return {
      backgroundColor: 'transparent',
      tooltip: { trigger: 'axis', ...ct.tooltip },
      grid: { left: 16, right: 24, top: 16, bottom: 20, containLabel: true },
      xAxis: {
        type: 'value',
        axisLabel: { color: ct.axisLabel },
        splitLine: { lineStyle: { color: ct.splitLine, type: 'dashed' } },
      },
      yAxis: {
        type: 'category',
        data: top.map((t) => t.user),
        axisLabel: { color: ct.axisLabelStrong },
        axisLine: { lineStyle: { color: ct.axisLine } },
      },
      series: [
        {
          name: 'Mentions',
          type: 'bar',
          data: top.map((t) => t.frequency),
          itemStyle: { color: '#38bdf8', borderRadius: [0, 6, 6, 0] },
        },
      ],
    };
  }, [taggedUsers, ct]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-lg font-semibold text-slate-100">Top Statistics</h2>
          <p className="text-xs text-slate-400">
            Scope: <span className="text-emerald-400">{selectedUser}</span>
          </p>
        </div>
        <div className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/25 bg-emerald-500/10 px-3 py-1 text-xs font-medium text-emerald-300">
          <Zap className="h-3.5 w-3.5" />
          Computed in {topStats.computeTimeMs} ms
        </div>
      </div>

      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
        <StatCard
          label="Total Messages"
          value={topStats.totalMessages}
          subtext={`${topStats.avgMessagesPerDay.toFixed(1)} msgs / active day`}
          icon={<MessageSquare className="h-4 w-4" />}
          accent="emerald"
        />
        <StatCard
          label="Total Words"
          value={topStats.totalWords}
          subtext={`${topStats.avgWordsPerMessage.toFixed(1)} avg words / msg`}
          icon={<Type className="h-4 w-4" />}
          accent="sky"
        />
        <StatCard
          label="Avg Words / Msg"
          value={Math.ceil(topStats.avgWordsPerMessage)}
          subtext={`Exact: ${topStats.avgWordsPerMessage.toFixed(2)}`}
          icon={<AlignLeft className="h-4 w-4" />}
          accent="violet"
        />
        <StatCard
          label="Media Shared"
          value={topStats.mediaShared}
          icon={<Image className="h-4 w-4" />}
          accent="amber"
        />
        <StatCard
          label="Links Shared"
          value={topStats.linksShared}
          icon={<Link2 className="h-4 w-4" />}
          accent="cyan"
        />
        <StatCard
          label="Emojis Shared"
          value={topStats.emojisShared}
          icon={<Smile className="h-4 w-4" />}
          accent="rose"
        />
        <StatCard
          label="Active Days"
          value={topStats.activeDays}
          icon={<CalendarDays className="h-4 w-4" />}
          accent="emerald"
        />
        <StatCard
          label="Deleted Messages"
          value={topStats.deletedMessages}
          icon={<Trash2 className="h-4 w-4" />}
          accent="rose"
        />
      </div>

      {selectedUser === 'All' && (
        <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
          <div className="rounded-xl border border-slate-800/80 bg-[#0f1620] p-5">
            <h3 className="text-sm font-semibold text-slate-100">User Who Chats the Most</h3>
            <p className="mb-3 text-xs text-slate-400">Top contributors by message volume</p>
            <EChartBox
              option={topUsersOption}
              height={300}
              chartKey="UserWhoChatsTheMost"
              isDark={isDark}
              onRegisterExport={onRegisterExport}
            />
          </div>

          <div className="rounded-xl border border-slate-800/80 bg-[#0f1620] p-5">
            <h3 className="text-sm font-semibold text-slate-100">Contribution Breakdown</h3>
            <p className="mb-3 text-xs text-slate-400">Detailed per-participant metrics</p>
            <div className="max-h-[300px] overflow-auto">
              <table className="w-full text-left text-xs">
                <thead className="sticky top-0 bg-[#0f1620] text-slate-400">
                  <tr className="border-b border-slate-800">
                    <th className="py-2 pr-3 font-medium">User</th>
                    <th className="py-2 px-2 font-medium text-right">Msgs</th>
                    <th className="py-2 px-2 font-medium text-right">Share</th>
                    <th className="py-2 px-2 font-medium text-right">Words</th>
                    <th className="py-2 px-2 font-medium text-right">Media</th>
                    <th className="py-2 pl-2 font-medium text-right">Emojis</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/60">
                  {userContributions.map((u) => (
                    <tr key={u.user} className="hover:bg-slate-800/30">
                      <td className="py-2 pr-3 font-medium text-slate-200">{u.user}</td>
                      <td className="py-2 px-2 text-right text-slate-300">
                        {u.messageCount.toLocaleString()}
                      </td>
                      <td className="py-2 px-2 text-right font-medium text-emerald-400">
                        {u.percentage.toFixed(1)}%
                      </td>
                      <td className="py-2 px-2 text-right text-slate-300">
                        {u.wordCount.toLocaleString()}
                      </td>
                      <td className="py-2 px-2 text-right text-slate-400">
                        {u.mediaCount.toLocaleString()}
                      </td>
                      <td className="py-2 pl-2 text-right text-slate-400">
                        {u.emojiCount.toLocaleString()}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {selectedUser === 'All' && (
        <div className="rounded-xl border border-slate-800/80 bg-[#0f1620] p-5">
          <h3 className="text-sm font-semibold text-slate-100">Most Mentioned (Tagged) Users</h3>
          <p className="mb-3 text-xs text-slate-400">@mentions and phone number tags across messages</p>
          {taggedUsers.length > 0 ? (
            <EChartBox
              option={taggedOption}
              height={Math.max(220, Math.min(taggedUsers.length, 12) * 32)}
              chartKey="MostMentionedUsers"
              isDark={isDark}
              onRegisterExport={onRegisterExport}
            />
          ) : (
            <div className="rounded-lg border border-dashed border-slate-800 py-10 text-center text-xs text-slate-500">
              No @user or @phone mentions found in this chat.
            </div>
          )}
        </div>
      )}
    </div>
  );
}
