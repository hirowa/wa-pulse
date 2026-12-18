import { useEffect, useMemo, useState } from 'react';
import type { EChartsOption } from 'echarts';
import type { CompareUsersResponse } from '../../types/analytics';
import { compareChatUsers } from '../../services/tauriApi';
import { EChartBox } from '../../components/atoms/EChartBox';
import { getChartTheme } from '../../utils/chartTheme';

interface CompareTabProps {
  chatId: string;
  users: string[];
  startDate: string;
  endDate: string;
  isDark: boolean;
}

export function CompareTab({ chatId, users, startDate, endDate, isDark }: CompareTabProps) {
  const ct = getChartTheme(isDark);
  const [userA, setUserA] = useState(users[0] ?? '');
  const [userB, setUserB] = useState(users[1] ?? users[0] ?? '');
  const [data, setData] = useState<CompareUsersResponse | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (users.length > 0 && !users.includes(userA)) setUserA(users[0]);
    if (users.length > 1 && !users.includes(userB)) setUserB(users[1]);
  }, [users, userA, userB]);

  useEffect(() => {
    if (!userA || !userB) return;
    let active = true;
    setLoading(true);
    compareChatUsers({
      chatId,
      userA,
      userB,
      startDate: startDate || null,
      endDate: endDate || null,
    })
      .then((res) => {
        if (active) setData(res);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [chatId, userA, userB, startDate, endDate]);

  const hourlyOption = useMemo<EChartsOption>(() => {
    if (!data) return {};
    return {
      backgroundColor: 'transparent',
      tooltip: { trigger: 'axis', ...ct.tooltip },
      legend: { top: 0, textStyle: { color: ct.legendText } },
      grid: { left: 16, right: 16, top: 36, bottom: 24, containLabel: true },
      xAxis: {
        type: 'category',
        data: Array.from({ length: 24 }, (_, i) => `${String(i).padStart(2, '0')}h`),
        axisLabel: { color: ct.axisLabel },
      },
      yAxis: {
        type: 'value',
        axisLabel: { color: ct.axisLabel },
        splitLine: { lineStyle: { color: ct.splitLine, type: 'dashed' } },
      },
      series: [
        {
          name: data.sideA.user,
          type: 'line',
          smooth: true,
          data: data.sideA.hourlyActivity,
          lineStyle: { color: '#25D366', width: 2.5 },
          itemStyle: { color: '#25D366' },
        },
        {
          name: data.sideB.user,
          type: 'line',
          smooth: true,
          data: data.sideB.hourlyActivity,
          lineStyle: { color: '#38bdf8', width: 2.5 },
          itemStyle: { color: '#38bdf8' },
        },
      ],
    };
  }, [data, ct]);

  if (users.length < 2) {
    return (
      <div className="rounded-xl border border-slate-800 bg-[#0f1620] p-8 text-center text-sm text-slate-400">
        Need at least 2 participants in this chat to run User vs. User comparison.
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center gap-4 rounded-xl border border-slate-800/80 bg-[#0f1620] p-4">
        <div className="flex items-center gap-2">
          <span className="h-3 w-3 rounded-full bg-emerald-400" />
          <select
            value={userA}
            onChange={(e) => setUserA(e.target.value)}
            className="rounded-lg border border-slate-700 bg-[#090d12] px-3 py-1.5 text-sm text-slate-100"
          >
            {users.map((u) => (
              <option key={u} value={u}>
                {u}
              </option>
            ))}
          </select>
        </div>

        <span className="text-xs font-bold uppercase tracking-widest text-slate-500">VS</span>

        <div className="flex items-center gap-2">
          <span className="h-3 w-3 rounded-full bg-sky-400" />
          <select
            value={userB}
            onChange={(e) => setUserB(e.target.value)}
            className="rounded-lg border border-slate-700 bg-[#090d12] px-3 py-1.5 text-sm text-slate-100"
          >
            {users.map((u) => (
              <option key={u} value={u}>
                {u}
              </option>
            ))}
          </select>
        </div>

        {loading && <span className="text-xs text-slate-400">Comparing...</span>}
      </div>

      {data && (
        <>
          <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
            {[
              { side: data.sideA, accent: 'border-emerald-500/30 text-emerald-400' },
              { side: data.sideB, accent: 'border-sky-500/30 text-sky-400' },
            ].map(({ side, accent }) => (
              <div
                key={side.user}
                className={`rounded-xl border bg-[#0f1620] p-5 ${accent.split(' ')[0]}`}
              >
                <h3 className={`text-base font-bold ${accent.split(' ')[1]}`}>{side.user}</h3>
                <div className="mt-4 grid grid-cols-2 gap-3 text-xs">
                  <div className="rounded-lg bg-[#090d12] p-3">
                    <p className="text-slate-400">Messages</p>
                    <p className="mt-1 text-lg font-bold text-slate-100">
                      {side.topStats.totalMessages.toLocaleString()}
                    </p>
                  </div>
                  <div className="rounded-lg bg-[#090d12] p-3">
                    <p className="text-slate-400">Avg Words/Msg</p>
                    <p className="mt-1 text-lg font-bold text-slate-100">
                      {side.topStats.avgWordsPerMessage.toFixed(1)}
                    </p>
                  </div>
                  <div className="rounded-lg bg-[#090d12] p-3">
                    <p className="text-slate-400">Avg Reply Time</p>
                    <p className="mt-1 text-lg font-bold text-slate-100">
                      {side.avgResponseMinutes.toFixed(1)} min
                    </p>
                  </div>
                  <div className="rounded-lg bg-[#090d12] p-3">
                    <p className="text-slate-400">Avg Sentiment</p>
                    <p className="mt-1 text-lg font-bold text-slate-100">
                      {side.sentimentAvg.toFixed(3)}
                    </p>
                  </div>
                </div>

                <div className="mt-4">
                  <p className="text-xs font-medium text-slate-400">Top Emojis</p>
                  <div className="mt-1.5 flex flex-wrap gap-2">
                    {side.topEmojis.slice(0, 6).map((e) => (
                      <span
                        key={e.emoji}
                        className="rounded-md bg-[#090d12] px-2 py-1 text-xs text-slate-200"
                      >
                        {e.emoji} {e.frequency}
                      </span>
                    ))}
                  </div>
                </div>

                <div className="mt-4">
                  <p className="text-xs font-medium text-slate-400">Signature Words</p>
                  <div className="mt-1.5 flex flex-wrap gap-1.5">
                    {side.topWords.slice(0, 8).map((w) => (
                      <span
                        key={w.word}
                        className="rounded-full border border-slate-800 bg-[#090d12] px-2.5 py-0.5 text-xs text-slate-300"
                      >
                        {w.word} ({w.frequency})
                      </span>
                    ))}
                  </div>
                </div>
              </div>
            ))}
          </div>

          <div className="rounded-xl border border-slate-800/80 bg-[#0f1620] p-5">
            <h3 className="mb-3 text-sm font-semibold text-slate-100">
              24-Hour Activity Rhythm Overlay
            </h3>
            <EChartBox option={hourlyOption} height={280} isDark={isDark} />
          </div>
        </>
      )}
    </div>
  );
}
