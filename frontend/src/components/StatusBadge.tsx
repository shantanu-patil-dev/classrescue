import React from 'react';

export type BadgeTone = 'neutral' | 'success' | 'warning' | 'danger' | 'indigo' | 'violet' | 'cyan' | 'info' | 'forest';

const TONE_CLASSES: Record<BadgeTone, string> = {
  neutral: 'bg-slate-100 text-slate-700 border-slate-200/80 dark:bg-slate-800/70 dark:text-slate-300 dark:border-slate-700',
  success:
    'bg-emerald-50 text-emerald-700 border-emerald-200/90 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-800/60',
  forest:
    'bg-indigo-50 text-indigo-700 border-indigo-200/90 dark:bg-indigo-950/50 dark:text-indigo-300 dark:border-indigo-800/60',
  indigo:
    'bg-indigo-50 text-indigo-700 border-indigo-200/90 dark:bg-indigo-950/50 dark:text-indigo-300 dark:border-indigo-800/60',
  violet:
    'bg-violet-50 text-violet-700 border-violet-200/90 dark:bg-violet-950/50 dark:text-violet-300 dark:border-violet-800/60',
  cyan:
    'bg-cyan-50 text-cyan-700 border-cyan-200/90 dark:bg-cyan-950/50 dark:text-cyan-300 dark:border-cyan-800/60',
  warning:
    'bg-amber-50 text-amber-800 border-amber-200/90 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-800/60',
  danger:
    'bg-rose-50 text-rose-700 border-rose-200/90 dark:bg-rose-950/50 dark:text-rose-300 dark:border-rose-800/60',
  info:
    'bg-sky-50 text-sky-700 border-sky-200/90 dark:bg-sky-950/50 dark:text-sky-300 dark:border-sky-800/60',
};

const DOT_COLORS: Record<BadgeTone, string> = {
  neutral: 'bg-slate-400',
  success: 'bg-emerald-500',
  forest: 'bg-indigo-500',
  indigo: 'bg-indigo-500',
  violet: 'bg-violet-500',
  cyan: 'bg-cyan-500',
  warning: 'bg-amber-500',
  danger: 'bg-rose-500',
  info: 'bg-sky-500',
};

export function StatusBadge({
  children,
  tone = 'neutral',
  dot = false,
  className = '',
}: {
  children: React.ReactNode;
  tone?: BadgeTone;
  dot?: boolean;
  className?: string;
}) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold tracking-tight whitespace-nowrap ${TONE_CLASSES[tone]} ${className}`}
    >
      {dot && <span className={`h-1.5 w-1.5 rounded-full ${DOT_COLORS[tone]}`} />}
      {children}
    </span>
  );
}
