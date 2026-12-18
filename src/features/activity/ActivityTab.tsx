import { useMemo, useState } from 'react';
import type { EChartsOption } from 'echarts';
import type { AnalyticsResponse } from '../../types/analytics';
import { EChartBox } from '../../components/atoms/EChartBox';
import { getChartTheme } from '../../utils/chartTheme';

interface ActivityTabProps {
  data: AnalyticsResponse;
  isDark: boolean;
  onRegisterExport: (key: string, getter: () => string | null) => void;
}

const SHORT_DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

export function ActivityTab({ data, isDark, onRegisterExport }: ActivityTabProps) {
  const [granularity, setGranularity] = useState<'daily' | 'monthly'>('daily');
  const ct = getChartTheme(isDark);

  const timelineOption = useMemo<EChartsOption>(() => {
    const pts = granularity === 'daily' ? data.dailyTimeline : data.monthlyTimeline;
    return {
      backgroundColor: 'transparent',
      tooltip: { trigger: 'axis', ...ct.tooltip },
      grid: { left: 16, right: 20, top: 24, bottom: 64, containLabel: true },
      dataZoom: [
        { type: 'inside', start: 0, end: 100 },
        {
          type: 'slider',
          height: 22,
          bottom: 10,
          borderColor: ct.axisLine,
          fillerColor: 'rgba(37, 211, 102, 0.18)',
          handleStyle: { color: '#25D366' },
          textStyle: { color: ct.axisLabel },
        },
      ],
      xAxis: {
        type: 'category',
        data: pts.map((p) => p.date),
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
          name: 'Messages',
          type: 'line',
          smooth: 0.25,
          showSymbol: pts.length < 60,
          data: pts.map((p) => p.count),
          lineStyle: { color: '#25D366', width: 2 },
          itemStyle: { color: '#25D366' },
          areaStyle: {
            color: {
              type: 'linear',
              x: 0,
              y: 0,
              x2: 0,
              y2: 1,
              colorStops: [
                { offset: 0, color: 'rgba(37, 211, 102, 0.35)' },
                { offset: 1, color: 'rgba(37, 211, 102, 0.02)' },
              ],
            },
          },
        },
      ],
    };
  }, [data.dailyTimeline, data.monthlyTimeline, granularity, ct]);

  const weekdayOption = useMemo<EChartsOption>(() => ({
    backgroundColor: 'transparent',
    tooltip: { trigger: 'axis', ...ct.tooltip },
    grid: { left: 16, right: 16, top: 20, bottom: 24, containLabel: true },
    xAxis: {
      type: 'category',
      data: data.weekdayActivity.map((d) => d.label.slice(0, 3)),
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
        name: 'Messages',
        type: 'bar',
        data: data.weekdayActivity.map((d) => d.count),
        itemStyle: { color: '#25D366', borderRadius: [6, 6, 0, 0] },
      },
    ],
  }), [data.weekdayActivity, ct]);

  const monthOption = useMemo<EChartsOption>(() => ({
    backgroundColor: 'transparent',
    tooltip: { trigger: 'axis', ...ct.tooltip },
    grid: { left: 16, right: 16, top: 20, bottom: 32, containLabel: true },
    xAxis: {
      type: 'category',
      data: data.monthActivity.map((m) => m.label.slice(0, 3)),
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
        name: 'Messages',
        type: 'bar',
        data: data.monthActivity.map((m) => m.count),
        itemStyle: { color: '#38bdf8', borderRadius: [6, 6, 0, 0] },
      },
    ],
  }), [data.monthActivity, ct]);

  const heatmapOption = useMemo<EChartsOption>(() => {
    const points: [number, number, number][] = [];
    let maxVal = 1;
    data.dayHourHeatmap.forEach((row, dayIdx) => {
      row.forEach((val, hourIdx) => {
        if (val > maxVal) maxVal = val;
        points.push([hourIdx, 6 - dayIdx, val]);
      });
    });

    return {
      backgroundColor: 'transparent',
      tooltip: {
        position: 'top',
        ...ct.tooltip,
        formatter: (params: unknown) => {
          const p = params as { value: [number, number, number] };
          const [hour, yIdx, count] = p.value;
          const day = SHORT_DAYS[6 - yIdx];
          return `${day} ${String(hour).padStart(2, '0')}:00 — <b>${count.toLocaleString()}</b> msgs`;
        },
      },
      grid: { left: 48, right: 20, top: 12, bottom: 78 },
      xAxis: {
        type: 'category',
        data: Array.from({ length: 24 }, (_, i) => `${String(i).padStart(2, '0')}h`),
        axisTick: { alignWithLabel: true },
        axisLine: { lineStyle: { color: ct.axisLine } },
        axisLabel: { color: ct.axisLabel, fontSize: 11, margin: 10 },
      },
      yAxis: {
        type: 'category',
        data: [...SHORT_DAYS].reverse(),
        axisLine: { lineStyle: { color: ct.axisLine } },
        axisLabel: { color: ct.axisLabelStrong, fontSize: 11 },
      },
      visualMap: {
        min: 0,
        max: maxVal,
        calculable: false,
        orient: 'horizontal',
        left: 'center',
        bottom: 6,
        itemWidth: 12,
        itemHeight: 180,
        text: [maxVal.toLocaleString(), '0'],
        textGap: 10,
        inRange: {
          color: ct.heatmapRange,
        },
        textStyle: { color: ct.axisLabel, fontSize: 11 },
      },
      series: [
        {
          name: 'Activity',
          type: 'heatmap',
          data: points,
          itemStyle: {
            borderColor: isDark ? '#0b1017' : '#ffffff',
            borderWidth: 1.5,
            borderRadius: 3,
          },
          emphasis: {
            itemStyle: { borderColor: isDark ? '#f8fafc' : '#0f172a', borderWidth: 1.5 },
          },
        },
      ],
    };
  }, [data.dayHourHeatmap, ct, isDark]);

  return (
    <div className="space-y-6">
      <div className="rounded-xl border border-slate-800/80 bg-[#0f1620] p-5">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-semibold text-slate-100">Message Timeline</h3>
            <p className="text-xs text-slate-400">Drag the slider or scroll to zoom into any date range</p>
          </div>
          <div className="inline-flex rounded-lg border border-slate-800 bg-[#090d12] p-0.5 text-xs">
            <button
              onClick={() => setGranularity('daily')}
              className={`rounded-md px-3 py-1 font-medium transition ${
                granularity === 'daily'
                  ? 'bg-emerald-500/20 text-emerald-300'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              Daily
            </button>
            <button
              onClick={() => setGranularity('monthly')}
              className={`rounded-md px-3 py-1 font-medium transition ${
                granularity === 'monthly'
                  ? 'bg-emerald-500/20 text-emerald-300'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              Monthly
            </button>
          </div>
        </div>
        <EChartBox
          option={timelineOption}
          height={320}
          chartKey="DailyTimeline"
          isDark={isDark}
          onRegisterExport={onRegisterExport}
        />
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="rounded-xl border border-slate-800/80 bg-[#0f1620] p-5">
          <h3 className="text-sm font-semibold text-slate-100">Top Messaging Days</h3>
          <p className="mb-3 text-xs text-slate-400">Distribution across days of the week</p>
          <EChartBox
            option={weekdayOption}
            height={260}
            chartKey="TopMessagingDays"
            isDark={isDark}
            onRegisterExport={onRegisterExport}
          />
        </div>

        <div className="rounded-xl border border-slate-800/80 bg-[#0f1620] p-5">
          <h3 className="text-sm font-semibold text-slate-100">Top Messaging Months</h3>
          <p className="mb-3 text-xs text-slate-400">Seasonal activity by month</p>
          <EChartBox
            option={monthOption}
            height={260}
            chartKey="TopMessagingMonths"
            isDark={isDark}
            onRegisterExport={onRegisterExport}
          />
        </div>
      </div>

      <div className="rounded-xl border border-slate-800/80 bg-[#0f1620] p-5">
        <h3 className="text-sm font-semibold text-slate-100">Day × Hour Activity Heatmap</h3>
        <p className="mb-3 text-xs text-slate-400">Exact peak chatting hours across the week</p>
        <EChartBox
          option={heatmapOption}
          height={330}
          chartKey="DayHourActivityHeatmap"
          isDark={isDark}
          onRegisterExport={onRegisterExport}
        />
      </div>
    </div>
  );
}
