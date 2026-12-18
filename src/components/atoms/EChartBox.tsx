import { useEffect, useRef } from 'react';
import * as echarts from 'echarts';
import type { EChartsOption } from 'echarts';

interface EChartBoxProps {
  option: EChartsOption;
  height?: number | string;
  chartKey?: string;
  isDark?: boolean;
  onRegisterExport?: (key: string, getter: () => string | null) => void;
}

export function EChartBox({
  option,
  height = 320,
  chartKey,
  isDark = true,
  onRegisterExport,
}: EChartBoxProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const instanceRef = useRef<echarts.ECharts | null>(null);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const chart = echarts.init(el, undefined, { renderer: 'canvas' });
    instanceRef.current = chart;

    const observer = new ResizeObserver(() => {
      chart.resize();
    });
    observer.observe(el);

    return () => {
      observer.disconnect();
      chart.dispose();
      instanceRef.current = null;
    };
  }, []);

  useEffect(() => {
    if (chartKey && onRegisterExport) {
      onRegisterExport(chartKey, () => {
        if (!instanceRef.current || instanceRef.current.isDisposed()) return null;
        return instanceRef.current.getDataURL({
          type: 'png',
          pixelRatio: 2,
          backgroundColor: isDark ? '#0f1620' : '#ffffff',
        });
      });
    }
  }, [chartKey, isDark, onRegisterExport]);

  useEffect(() => {
    if (instanceRef.current) {
      instanceRef.current.setOption(option, { notMerge: true });
    }
  }, [option]);

  return <div ref={containerRef} style={{ width: '100%', height }} />;
}
