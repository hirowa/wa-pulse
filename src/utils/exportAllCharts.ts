import * as echarts from 'echarts';
import type { EChartsOption } from 'echarts';
import JSZip from 'jszip';
import type { AnalyticsResponse, WordFrequency } from '../types/analytics';
import { getChartTheme } from './chartTheme';

const SHORT_DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

function renderEChartOffscreen(
  option: EChartsOption,
  isDark: boolean,
  width = 1200,
  height = 660
): string | null {
  const container = document.createElement('div');
  container.style.position = 'fixed';
  container.style.left = '-99999px';
  container.style.top = '-99999px';
  container.style.width = `${width}px`;
  container.style.height = `${height}px`;
  document.body.appendChild(container);

  try {
    const chart = echarts.init(container, undefined, {
      renderer: 'canvas',
      width,
      height,
    });
    chart.setOption({ ...option, animation: false });
    const dataUrl = chart.getDataURL({
      type: 'png',
      pixelRatio: 2,
      backgroundColor: isDark ? '#0f1620' : '#ffffff',
    });
    chart.dispose();
    return dataUrl;
  } finally {
    document.body.removeChild(container);
  }
}

function renderWordCloudOffscreen(words: WordFrequency[], isDark: boolean): string | null {
  if (words.length === 0) return null;
  const width = 1200;
  const height = 660;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  ctx.fillStyle = isDark ? '#0f1620' : '#ffffff';
  ctx.fillRect(0, 0, width, height);

  const palette = isDark
    ? ['#25D366', '#34d399', '#38bdf8', '#818cf8', '#f472b6', '#fbbf24', '#2dd4bf', '#a78bfa']
    : ['#059669', '#0284c7', '#4f46e5', '#db2777', '#d97706', '#0d9488', '#7c3aed', '#16a34a'];

  const maxFreq = words[0].frequency;
  const minFreq = words[words.length - 1].frequency;
  const spread = Math.max(1, maxFreq - minFreq);
  const placed: { x: number; y: number; w: number; h: number }[] = [];
  const cx = width / 2;
  const cy = height / 2;

  const overlaps = (
    a: { x: number; y: number; w: number; h: number },
    b: { x: number; y: number; w: number; h: number }
  ) => !(a.x + a.w < b.x || a.x > b.x + b.w || a.y + a.h < b.y || a.y > b.y + b.h);

  for (let i = 0; i < Math.min(words.length, 100); i++) {
    const item = words[i];
    const norm = (item.frequency - minFreq) / spread;
    const fontSize = Math.round(20 + Math.pow(norm, 0.65) * 64);
    ctx.font = `${norm > 0.5 ? 700 : 500} ${fontSize}px Inter, system-ui, sans-serif`;
    const metrics = ctx.measureText(item.word);
    const textW = metrics.width + 12;
    const textH = fontSize * 1.1;

    for (let step = 0; step < 500; step++) {
      const angle = step * 0.28;
      const radius = 3.8 * angle;
      const x = cx + Math.cos(angle) * radius * 1.45 - textW / 2;
      const y = cy + Math.sin(angle) * radius * 0.9 - textH / 2;
      if (x < 16 || y < 16 || x + textW > width - 16 || y + textH > height - 16) continue;
      const candidate = { x, y, w: textW, h: textH };
      if (!placed.some((p) => overlaps(candidate, p))) {
        placed.push(candidate);
        ctx.fillStyle = palette[i % palette.length];
        ctx.textBaseline = 'top';
        ctx.textAlign = 'left';
        ctx.fillText(item.word, x + 6, y + 4);
        break;
      }
    }
  }

  return canvas.toDataURL('image/png');
}

export async function generateAllChartsZip(
  data: AnalyticsResponse,
  selectedUser: string,
  isDark: boolean
): Promise<{ bytes: Uint8Array; count: number }> {
  const ct = getChartTheme(isDark);
  const zip = new JSZip();
  let count = 0;

  const addChart = (filename: string, dataUrl: string | null) => {
    if (dataUrl && dataUrl.includes(',')) {
      zip.file(filename, dataUrl.split(',')[1], { base64: true });
      count++;
    }
  };

  if (selectedUser === 'All' && data.userContributions.length > 0) {
    const top = data.userContributions.slice(0, 12);
    addChart(
      '01_TopUsers.png',
      renderEChartOffscreen(
        {
          title: { text: 'Top Users by Message Count', left: 20, top: 12, textStyle: { color: ct.pieLabel } },
          grid: { left: 40, right: 30, top: 60, bottom: 60, containLabel: true },
          xAxis: { type: 'category', data: top.map((u) => u.user), axisLabel: { color: ct.axisLabel, rotate: 20 } },
          yAxis: { type: 'value', axisLabel: { color: ct.axisLabel }, splitLine: { lineStyle: { color: ct.splitLine, type: 'dashed' } } },
          series: [{ type: 'bar', data: top.map((u) => u.messageCount), itemStyle: { color: '#25D366', borderRadius: [6, 6, 0, 0] } }],
        },
        isDark
      )
    );
  }

  if (selectedUser === 'All' && data.taggedUsers.length > 0) {
    const top = [...data.taggedUsers].slice(0, 12).reverse();
    addChart(
      '02_MostMentionedUsers.png',
      renderEChartOffscreen(
        {
          title: { text: 'Most Mentioned (Tagged) Users', left: 20, top: 12, textStyle: { color: ct.pieLabel } },
          grid: { left: 40, right: 30, top: 60, bottom: 30, containLabel: true },
          xAxis: { type: 'value', axisLabel: { color: ct.axisLabel }, splitLine: { lineStyle: { color: ct.splitLine, type: 'dashed' } } },
          yAxis: { type: 'category', data: top.map((t) => t.user), axisLabel: { color: ct.axisLabelStrong } },
          series: [{ type: 'bar', data: top.map((t) => t.frequency), itemStyle: { color: '#38bdf8', borderRadius: [0, 6, 6, 0] } }],
        },
        isDark
      )
    );
  }

  if (data.dailyTimeline.length > 0) {
    addChart(
      '03_DailyTimeline.png',
      renderEChartOffscreen(
        {
          title: { text: 'Daily Message Timeline', left: 20, top: 12, textStyle: { color: ct.pieLabel } },
          grid: { left: 40, right: 30, top: 60, bottom: 40, containLabel: true },
          xAxis: { type: 'category', data: data.dailyTimeline.map((p) => p.date), axisLabel: { color: ct.axisLabel } },
          yAxis: { type: 'value', axisLabel: { color: ct.axisLabel }, splitLine: { lineStyle: { color: ct.splitLine, type: 'dashed' } } },
          series: [{ type: 'line', smooth: 0.25, showSymbol: false, data: data.dailyTimeline.map((p) => p.count), lineStyle: { color: '#25D366', width: 2 } }],
        },
        isDark
      )
    );
  }

  if (data.monthlyTimeline.length > 0) {
    addChart(
      '04_MonthlyTimeline.png',
      renderEChartOffscreen(
        {
          title: { text: 'Monthly Message Timeline', left: 20, top: 12, textStyle: { color: ct.pieLabel } },
          grid: { left: 40, right: 30, top: 60, bottom: 40, containLabel: true },
          xAxis: { type: 'category', data: data.monthlyTimeline.map((p) => p.date), axisLabel: { color: ct.axisLabel } },
          yAxis: { type: 'value', axisLabel: { color: ct.axisLabel }, splitLine: { lineStyle: { color: ct.splitLine, type: 'dashed' } } },
          series: [{ type: 'line', smooth: 0.25, data: data.monthlyTimeline.map((p) => p.count), lineStyle: { color: '#25D366', width: 2.5 }, itemStyle: { color: '#25D366' } }],
        },
        isDark
      )
    );
  }

  addChart(
    '05_TopMessagingDays.png',
    renderEChartOffscreen(
      {
        title: { text: 'Top Messaging Days', left: 20, top: 12, textStyle: { color: ct.pieLabel } },
        grid: { left: 40, right: 30, top: 60, bottom: 30, containLabel: true },
        xAxis: { type: 'category', data: data.weekdayActivity.map((d) => d.label), axisLabel: { color: ct.axisLabel } },
        yAxis: { type: 'value', axisLabel: { color: ct.axisLabel }, splitLine: { lineStyle: { color: ct.splitLine, type: 'dashed' } } },
        series: [{ type: 'bar', data: data.weekdayActivity.map((d) => d.count), itemStyle: { color: '#25D366', borderRadius: [6, 6, 0, 0] } }],
      },
      isDark
    )
  );

  addChart(
    '06_TopMessagingMonths.png',
    renderEChartOffscreen(
      {
        title: { text: 'Top Messaging Months', left: 20, top: 12, textStyle: { color: ct.pieLabel } },
        grid: { left: 40, right: 30, top: 60, bottom: 40, containLabel: true },
        xAxis: { type: 'category', data: data.monthActivity.map((m) => m.label.slice(0, 3)), axisLabel: { color: ct.axisLabel } },
        yAxis: { type: 'value', axisLabel: { color: ct.axisLabel }, splitLine: { lineStyle: { color: ct.splitLine, type: 'dashed' } } },
        series: [{ type: 'bar', data: data.monthActivity.map((m) => m.count), itemStyle: { color: '#38bdf8', borderRadius: [6, 6, 0, 0] } }],
      },
      isDark
    )
  );

  const points: [number, number, number][] = [];
  let maxVal = 1;
  data.dayHourHeatmap.forEach((row, dayIdx) => {
    row.forEach((val, hourIdx) => {
      if (val > maxVal) maxVal = val;
      points.push([hourIdx, 6 - dayIdx, val]);
    });
  });
  addChart(
    '07_DayHourHeatmap.png',
    renderEChartOffscreen(
      {
        title: { text: 'Day × Hour Activity Heatmap', left: 20, top: 12, textStyle: { color: ct.pieLabel } },
        grid: { left: 64, right: 30, top: 56, bottom: 80 },
        xAxis: { type: 'category', data: Array.from({ length: 24 }, (_, i) => `${String(i).padStart(2, '0')}h`), axisLabel: { color: ct.axisLabel } },
        yAxis: { type: 'category', data: [...SHORT_DAYS].reverse(), axisLabel: { color: ct.axisLabelStrong } },
        visualMap: { min: 0, max: maxVal, orient: 'horizontal', left: 'center', bottom: 10, itemWidth: 12, itemHeight: 200, text: [maxVal.toLocaleString(), '0'], inRange: { color: ct.heatmapRange }, textStyle: { color: ct.axisLabel } },
        series: [{ type: 'heatmap', data: points, itemStyle: { borderColor: isDark ? '#0b1017' : '#ffffff', borderWidth: 1.5, borderRadius: 3 } }],
      },
      isDark
    )
  );

  addChart('08_WordCloud.png', renderWordCloudOffscreen(data.wordCloud, isDark));

  if (data.emojiStats.length > 0) {
    const topE = data.emojiStats.slice(0, 12);
    addChart(
      '09_TopEmojis.png',
      renderEChartOffscreen(
        {
          title: { text: 'Top Emojis by Frequency', left: 20, top: 12, textStyle: { color: ct.pieLabel } },
          grid: { left: 40, right: 30, top: 60, bottom: 40, containLabel: true },
          xAxis: { type: 'category', data: topE.map((e) => e.emoji), axisLabel: { fontSize: 22 } },
          yAxis: { type: 'value', axisLabel: { color: ct.axisLabel }, splitLine: { lineStyle: { color: ct.splitLine, type: 'dashed' } } },
          series: [{ type: 'bar', data: topE.map((e) => e.frequency), itemStyle: { color: '#25D366', borderRadius: [6, 6, 0, 0] } }],
        },
        isDark
      )
    );
  }

  addChart(
    '10_SentimentDistribution.png',
    renderEChartOffscreen(
      {
        title: { text: 'Sentiment Distribution', left: 20, top: 12, textStyle: { color: ct.pieLabel } },
        legend: { bottom: 16, textStyle: { color: ct.legendText } },
        series: [
          {
            type: 'pie',
            radius: ['46%', '72%'],
            center: ['50%', '48%'],
            itemStyle: { borderRadius: 6, borderColor: ct.pieBorder, borderWidth: 3 },
            label: { show: true, color: ct.pieLabel, formatter: '{b}: {d}%' },
            data: [
              { value: data.sentiment.positive, name: 'Positive', itemStyle: { color: '#25D366' } },
              { value: data.sentiment.neutral, name: 'Neutral', itemStyle: { color: '#64748b' } },
              { value: data.sentiment.negative, name: 'Negative', itemStyle: { color: '#f43f5e' } },
            ],
          },
        ],
      },
      isDark
    )
  );

  if (data.sentiment.monthlyTrend.length > 0) {
    addChart(
      '11_SentimentTrend.png',
      renderEChartOffscreen(
        {
          title: { text: 'Monthly Sentiment Trend', left: 20, top: 12, textStyle: { color: ct.pieLabel } },
          grid: { left: 40, right: 30, top: 60, bottom: 40, containLabel: true },
          xAxis: { type: 'category', data: data.sentiment.monthlyTrend.map((m) => m.month), axisLabel: { color: ct.axisLabel } },
          yAxis: { type: 'value', axisLabel: { color: ct.axisLabel }, splitLine: { lineStyle: { color: ct.splitLine, type: 'dashed' } } },
          series: [{ type: 'line', smooth: true, data: data.sentiment.monthlyTrend.map((m) => Number(m.avgScore.toFixed(3))), lineStyle: { color: '#38bdf8', width: 2.5 }, itemStyle: { color: '#38bdf8' } }],
        },
        isDark
      )
    );
  }

  if (data.dynamics.userDynamics.length > 0) {
    const users = data.dynamics.userDynamics.slice(0, 12);
    addChart(
      '12_ResponseTimes.png',
      renderEChartOffscreen(
        {
          title: { text: 'Response Time Comparison (Minutes)', left: 20, top: 12, textStyle: { color: ct.pieLabel } },
          legend: { top: 14, right: 24, textStyle: { color: ct.legendText } },
          grid: { left: 40, right: 30, top: 64, bottom: 40, containLabel: true },
          xAxis: { type: 'category', data: users.map((u) => u.user), axisLabel: { color: ct.axisLabel } },
          yAxis: { type: 'value', axisLabel: { color: ct.axisLabel }, splitLine: { lineStyle: { color: ct.splitLine, type: 'dashed' } } },
          series: [
            { name: 'Median Reply (min)', type: 'bar', data: users.map((u) => Number(u.medianResponseMinutes.toFixed(1))), itemStyle: { color: '#25D366', borderRadius: [6, 6, 0, 0] } },
            { name: 'Avg Reply (min)', type: 'bar', data: users.map((u) => Number(u.avgResponseMinutes.toFixed(1))), itemStyle: { color: '#38bdf8', borderRadius: [6, 6, 0, 0] } },
          ],
        },
        isDark
      )
    );
  }

  const bytes = await zip.generateAsync({ type: 'uint8array' });
  return { bytes, count };
}
