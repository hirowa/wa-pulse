import type { ReactNode } from 'react';

interface StatCardProps {
  label: string;
  value: string | number;
  subtext?: string;
  icon: ReactNode;
  accent?: 'emerald' | 'sky' | 'amber' | 'violet' | 'rose' | 'cyan';
}

const ACCENT_CLASSES: Record<NonNullable<StatCardProps['accent']>, string> = {
  emerald: 'text-emerald-400 bg-emerald-500/10 border-emerald-500/20',
  sky: 'text-sky-400 bg-sky-500/10 border-sky-500/20',
  amber: 'text-amber-400 bg-amber-500/10 border-amber-500/20',
  violet: 'text-violet-400 bg-violet-500/10 border-violet-500/20',
  rose: 'text-rose-400 bg-rose-500/10 border-rose-500/20',
  cyan: 'text-cyan-400 bg-cyan-500/10 border-cyan-500/20',
};

export function StatCard({
  label,
  value,
  subtext,
  icon,
  accent = 'emerald',
}: StatCardProps) {
  return (
    <div className="rounded-xl border border-slate-800/80 bg-[#0f1620] p-4 transition-colors hover:border-slate-700/80">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-medium uppercase tracking-wider text-slate-400">{label}</p>
          <p className="mt-1.5 truncate text-2xl font-bold tracking-tight text-slate-100">
            {typeof value === 'number' ? value.toLocaleString() : value}
          </p>
          {subtext && <p className="mt-1 truncate text-xs text-slate-400">{subtext}</p>}
        </div>
        <div className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border ${ACCENT_CLASSES[accent]}`}>
          {icon}
        </div>
      </div>
    </div>
  );
}
