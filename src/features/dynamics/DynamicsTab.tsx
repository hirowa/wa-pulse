import { useMemo } from 'react';
import { Flame, Hourglass, MessageCircle, Moon } from 'lucide-react';
import type { EChartsOption } from 'echarts';
import type { AnalyticsResponse } from '../../types/analytics';
import { StatCard } from '../../components/atoms/StatCard';
import { EChartBox } from '../../components/atoms/EChartBox';
import { getChartTheme } from '../../utils/chartTheme';

interface DynamicsTabProps {
  data: AnalyticsResponse;
  isDark: boolean;
  onRegisterExport: (key: string, getter: () => string | null) => void;
}

function formatMinutes(mins: number): string {
  if (mins <= 0) return '—';
  if (mins < 1) return `${Math.round(mins * 60)}s`;
  if (mins < 60) return `${mins.toFixed(1)}m`;
  const h = Math.floor(mins / 60);
  const m = Math.round(mins % 60);
  return `${h}h ${m}m`;
}

export function DynamicsTab({ data, isDark, onRegisterExport }: DynamicsTabProps) {
  const { dynamics } = data;
  const ct = getChartTheme(isDark);

  const responseOption = useMemo<EChartsOption>(() => {
    const users = dynamics.userDynamics.slice(0, 12);
    return {
      backgroundColor: 'transparent',
      tooltip: { trigger: 'axis', ...ct.tooltip },
      legend: { top: 0, textStyle: { color: ct.legendText } },
      grid: { left: 16, right: 16, top: 36, bottom: 32, containLabel: true },
      xAxis: {
        type: 'category',
        data: users.map((u) => u.user),
        axisLabel: { color: ct.axisLabel, rotate: users.length > 5 ? 20 : 0 },
        axisLine: { lineStyle: { color: ct.axisLine } },
      },
      yAxis: {
        type: 'value',
        name: 'Minutes',
        nameTextStyle: { color: ct.axisLabel },
        axisLabel: { color: ct.axisLabel },
        splitLine: { lineStyle: { color: ct.splitLine, type: 'dashed' } },
      },
      series: [
        {
          name: 'Median Reply (min)',
          type: 'bar',
          data: users.map((u) => Number(u.medianResponseMinutes.toFixed(1))),
          itemStyle: { color: '#25D366', borderRadius: [6, 6, 0, 0] },
        },
        {
          name: 'Avg Reply (min)',
          type: 'bar',
          data: users.map((u) => Number(u.avgResponseMinutes.toFixed(1))),
          itemStyle: { color: '#38bdf8', borderRadius: [6, 6, 0, 0] },
        },
      ],
    };
  }, [dynamics.userDynamics, ct]);

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label="Longest Active Streak"
          value={`${dynamics.longestStreakDays} days`}
          subtext={dynamics.longestStreakRange || 'N/A'}
          icon={<Flame className="h-4 w-4" />}
          accent="emerald"
        />
        <StatCard
          label="Longest Silence Gap"
          value={`${Math.round(dynamics.longestGapDays)} days`}
          subtext={dynamics.longestGapRange || 'No gaps'}
          icon={<Hourglass className="h-4 w-4" />}
          accent="amber"
        />
        <StatCard
          label="Conversation Sessions"
          value={dynamics.totalSessions}
          subtext="New session after 4h+ gap"
          icon={<MessageCircle className="h-4 w-4" />}
          accent="sky"
        />
        <StatCard
          label="Top Night Owl"
          value={
            dynamics.userDynamics.length > 0
              ? [...dynamics.userDynamics].sort((a, b) => b.nightOwlPct - a.nightOwlPct)[0].user
              : 'N/A'
          }
          subtext="Most messages 10 PM – 5 AM"
          icon={<Moon className="h-4 w-4" />}
          accent="violet"
        />
      </div>

      <div className="rounded-xl border border-slate-800/80 bg-[#0f1620] p-5">
        <h3 className="text-sm font-semibold text-slate-100">Response Time Comparison</h3>
        <p className="mb-3 text-xs text-slate-400">
          Median vs. average reply latency (within 6-hour conversation windows)
        </p>
        <EChartBox
          option={responseOption}
          height={300}
          chartKey="ResponseTimes"
          isDark={isDark}
          onRegisterExport={onRegisterExport}
        />
      </div>

      <div className="rounded-xl border border-slate-800/80 bg-[#0f1620] p-5">
        <h3 className="mb-3 text-sm font-semibold text-slate-100">Participant Dynamics</h3>
        <div className="overflow-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-800 text-slate-400">
              <tr>
                <th className="py-2 pr-4 font-medium">User</th>
                <th className="py-2 px-3 text-right font-medium">Median Reply</th>
                <th className="py-2 px-3 text-right font-medium">Avg Reply</th>
                <th className="py-2 px-3 text-right font-medium">Convos Started</th>
                <th className="py-2 px-3 text-right font-medium">Max Double-Text</th>
                <th className="py-2 pl-3 text-right font-medium">Night Owl %</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60">
              {dynamics.userDynamics.map((u) => (
                <tr key={u.user} className="hover:bg-slate-800/30">
                  <td className="py-2 pr-4 font-medium text-slate-200">{u.user}</td>
                  <td className="py-2 px-3 text-right font-medium text-emerald-400">
                    {formatMinutes(u.medianResponseMinutes)}
                  </td>
                  <td className="py-2 px-3 text-right text-slate-300">
                    {formatMinutes(u.avgResponseMinutes)}
                  </td>
                  <td className="py-2 px-3 text-right text-slate-300">
                    {u.conversationsStarted.toLocaleString()}
                  </td>
                  <td className="py-2 px-3 text-right text-amber-300">
                    {u.maxConsecutiveMessages} msgs
                  </td>
                  <td className="py-2 pl-3 text-right text-violet-300">
                    {u.nightOwlPct.toFixed(1)}%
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
