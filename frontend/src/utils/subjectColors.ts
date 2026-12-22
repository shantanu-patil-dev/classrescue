export interface SubjectTheme {
  bg: string;
  border: string;
  accent: string;
  text: string;
  pillBg: string;
  pillText: string;
}

const PALETTE: Record<string, SubjectTheme> = {
  dsa: {
    bg: 'bg-indigo-50/90 dark:bg-indigo-950/40',
    border: 'border-indigo-200/90 dark:border-indigo-800/60',
    accent: 'bg-indigo-500',
    text: 'text-indigo-950 dark:text-indigo-100',
    pillBg: 'bg-indigo-100 dark:bg-indigo-900/60',
    pillText: 'text-indigo-700 dark:text-indigo-300',
  },
  dbms: {
    bg: 'bg-violet-50/90 dark:bg-violet-950/40',
    border: 'border-violet-200/90 dark:border-violet-800/60',
    accent: 'bg-violet-500',
    text: 'text-violet-950 dark:text-violet-100',
    pillBg: 'bg-violet-100 dark:bg-violet-900/60',
    pillText: 'text-violet-700 dark:text-violet-300',
  },
  os: {
    bg: 'bg-cyan-50/90 dark:bg-cyan-950/40',
    border: 'border-cyan-200/90 dark:border-cyan-800/60',
    accent: 'bg-cyan-500',
    text: 'text-cyan-950 dark:text-cyan-100',
    pillBg: 'bg-cyan-100 dark:bg-cyan-900/60',
    pillText: 'text-cyan-700 dark:text-cyan-300',
  },
  cn: {
    bg: 'bg-sky-50/90 dark:bg-sky-950/40',
    border: 'border-sky-200/90 dark:border-sky-800/60',
    accent: 'bg-sky-500',
    text: 'text-sky-950 dark:text-sky-100',
    pillBg: 'bg-sky-100 dark:bg-sky-900/60',
    pillText: 'text-sky-700 dark:text-sky-300',
  },
  se: {
    bg: 'bg-emerald-50/90 dark:bg-emerald-950/40',
    border: 'border-emerald-200/90 dark:border-emerald-800/60',
    accent: 'bg-emerald-500',
    text: 'text-emerald-950 dark:text-emerald-100',
    pillBg: 'bg-emerald-100 dark:bg-emerald-900/60',
    pillText: 'text-emerald-700 dark:text-emerald-300',
  },
  ai: {
    bg: 'bg-fuchsia-50/90 dark:bg-fuchsia-950/40',
    border: 'border-fuchsia-200/90 dark:border-fuchsia-800/60',
    accent: 'bg-fuchsia-500',
    text: 'text-fuchsia-950 dark:text-fuchsia-100',
    pillBg: 'bg-fuchsia-100 dark:bg-fuchsia-900/60',
    pillText: 'text-fuchsia-700 dark:text-fuchsia-300',
  },
  mathematics: {
    bg: 'bg-amber-50/90 dark:bg-amber-950/40',
    border: 'border-amber-200/90 dark:border-amber-800/60',
    accent: 'bg-amber-500',
    text: 'text-amber-950 dark:text-amber-100',
    pillBg: 'bg-amber-100 dark:bg-amber-900/60',
    pillText: 'text-amber-800 dark:text-amber-300',
  },
  'discrete math': {
    bg: 'bg-orange-50/90 dark:bg-orange-950/40',
    border: 'border-orange-200/90 dark:border-orange-800/60',
    accent: 'bg-orange-500',
    text: 'text-orange-950 dark:text-orange-100',
    pillBg: 'bg-orange-100 dark:bg-orange-900/60',
    pillText: 'text-orange-800 dark:text-orange-300',
  },
  algorithms: {
    bg: 'bg-teal-50/90 dark:bg-teal-950/40',
    border: 'border-teal-200/90 dark:border-teal-800/60',
    accent: 'bg-teal-500',
    text: 'text-teal-950 dark:text-teal-100',
    pillBg: 'bg-teal-100 dark:bg-teal-900/60',
    pillText: 'text-teal-700 dark:text-teal-300',
  },
  'web tech': {
    bg: 'bg-pink-50/90 dark:bg-pink-950/40',
    border: 'border-pink-200/90 dark:border-pink-800/60',
    accent: 'bg-pink-500',
    text: 'text-pink-950 dark:text-pink-100',
    pillBg: 'bg-pink-100 dark:bg-pink-900/60',
    pillText: 'text-pink-700 dark:text-pink-300',
  },
  cybersecurity: {
    bg: 'bg-rose-50/90 dark:bg-rose-950/40',
    border: 'border-rose-200/90 dark:border-rose-800/60',
    accent: 'bg-rose-500',
    text: 'text-rose-950 dark:text-rose-100',
    pillBg: 'bg-rose-100 dark:bg-rose-900/60',
    pillText: 'text-rose-700 dark:text-rose-300',
  },
};

export function getSubjectTheme(subject: string): SubjectTheme {
  const base = subject.trim().toLowerCase().replace(/\s+lab$/i, '');
  if (PALETTE[base]) return PALETTE[base];
  const keys = Object.keys(PALETTE);
  let hash = 0;
  for (let i = 0; i < base.length; i++) hash = (hash * 31 + base.charCodeAt(i)) % keys.length;
  return PALETTE[keys[hash]];
}

export const SUBJECT_LEGEND = [
  { label: 'DSA', color: 'bg-indigo-500' },
  { label: 'DBMS', color: 'bg-violet-500' },
  { label: 'OS', color: 'bg-cyan-500' },
  { label: 'CN', color: 'bg-sky-500' },
  { label: 'SE', color: 'bg-emerald-500' },
  { label: 'AI', color: 'bg-fuchsia-500' },
  { label: 'Math', color: 'bg-amber-500' },
  { label: 'Algo', color: 'bg-teal-500' },
  { label: 'Web', color: 'bg-pink-500' },
  { label: 'Cyber', color: 'bg-rose-500' },
];
