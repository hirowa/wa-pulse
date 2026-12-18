export function getChartTheme(isDark: boolean) {
  return {
    tooltip: {
      backgroundColor: isDark ? '#111923' : '#ffffff',
      borderColor: isDark ? '#1e293b' : '#e2e8f0',
      textStyle: { color: isDark ? '#e2e8f0' : '#0f172a' },
    },
    axisLabel: isDark ? '#94a3b8' : '#475569',
    axisLabelStrong: isDark ? '#cbd5e1' : '#334155',
    axisLine: isDark ? '#1e293b' : '#cbd5e1',
    splitLine: isDark ? '#1e293b' : '#e2e8f0',
    legendText: isDark ? '#cbd5e1' : '#334155',
    pieBorder: isDark ? '#0f1620' : '#ffffff',
    pieLabel: isDark ? '#e2e8f0' : '#0f172a',
    heatmapRange: isDark
      ? ['#0f172a', '#064e3b', '#059669', '#25D366', '#a7f3d0']
      : ['#f1f5f9', '#bbf7d0', '#34d399', '#10b981', '#047857'],
  };
}
