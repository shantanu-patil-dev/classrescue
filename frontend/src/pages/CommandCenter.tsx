import React, { useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
  Cell,
} from 'recharts';
import {
  ArrowRight,
  Calendar,
  CheckCircle2,
  Clock,
  FlaskConical,
  Send,
  ShieldCheck,
  Sparkles,
  Users,
  AlertCircle,
  Cpu,
  Zap,
  Activity,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { StatusBadge } from '../components/StatusBadge';
import { getSubjectTheme } from '../utils/subjectColors';

const QUICK_SCENARIOS = [
  'Patil sir is on leave after 11 AM.',
  'Lab 2 computers are unavailable today.',
  'Sharma sir is on leave today.',
  'Cancel all lectures of SY-A after lunch.',
];

const BAR_COLORS = ['#6366F1', '#8B5CF6', '#06B6D4', '#10B981', '#F59E0B', '#EC4899', '#6366F1', '#8B5CF6', '#06B6D4'];

export function CommandCenter() {
  const { dashboard, timetable, aiMode, theme, setActivePage, setQuickPrompt } = useApp();
  const [input, setInput] = useState('');

  const teacherChartData = useMemo(() => {
    if (!timetable) return [];
    return timetable.teachers.map((t) => ({
      name: t.shortName,
      hours: t.workload,
      util: Math.round(Math.min(100, (t.workload / Math.max(1, t.maxWeeklyHours)) * 100)),
    }));
  }, [timetable]);

  if (!dashboard || !timetable) {
    return (
      <div className="space-y-5">
        <div className="h-36 animate-pulse rounded-3xl bg-gradient-to-r from-indigo-500/20 to-violet-500/20" />
        <div className="grid grid-cols-1 gap-4 md:grid-cols-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-32 animate-pulse rounded-2xl bg-surface-muted" />
          ))}
        </div>
      </div>
    );
  }

  const m = dashboard.metrics;
  const s = dashboard.settings;
  const teacherMap = new Map(timetable.teachers.map((t) => [t.id, t]));
  const roomMap = new Map(timetable.rooms.map((r) => [r.id, r]));

  const launchRecovery = (text: string) => {
    if (!text.trim()) return;
    setQuickPrompt(text.trim());
    setActivePage('ai-recovery');
  };

  const handleQuickSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    launchRecovery(input);
  };

  const kpiCards = [
    {
      label: 'Timetable Integrity',
      value: dashboard.validation.isValid ? '100%' : `${dashboard.validation.conflicts.length} Clash`,
      subtitle: `${dashboard.validation.checkedSessions} active sessions verified`,
      icon: ShieldCheck,
      iconGrad: 'from-[#10B981] to-[#06B6D4]',
      accentBorder: 'hover:border-emerald-400/50',
      tint: 'from-emerald-500/5 via-transparent to-transparent',
    },
    {
      label: 'Active Disruptions',
      value: String(m.activeDisruptions),
      subtitle: m.pendingApprovals > 0 ? `${m.pendingApprovals} awaiting approval` : `${m.approvedDisruptions} resolved so far`,
      icon: AlertCircle,
      iconGrad: m.activeDisruptions > 0 ? 'from-[#F59E0B] to-[#F43F5E]' : 'from-[#6366F1] to-[#8B5CF6]',
      accentBorder: 'hover:border-violet-400/50',
      tint: 'from-violet-500/5 via-transparent to-transparent',
    },
    {
      label: 'Recovered Sessions',
      value: String(m.recoveredSessions),
      subtitle: `${m.generatedNotices} student notice${m.generatedNotices === 1 ? '' : 's'} drafted`,
      icon: CheckCircle2,
      iconGrad: 'from-[#6366F1] to-[#06B6D4]',
      accentBorder: 'hover:border-cyan-400/50',
      tint: 'from-cyan-500/5 via-transparent to-transparent',
    },
    {
      label: 'Resource Utilization',
      value: `${m.avgTeacherUtilization}%`,
      subtitle: `${m.roomCount} venues (${m.labCount} labs) · ${m.avgRoomUtilization}% booked`,
      icon: Users,
      iconGrad: 'from-[#8B5CF6] to-[#EC4899]',
      accentBorder: 'hover:border-indigo-400/50',
      tint: 'from-indigo-500/5 via-transparent to-transparent',
    },
  ];

  return (
    <div className="space-y-6">
      {/* Hero Banner with AI Quick Launch */}
      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#111827] via-[#1E1B4B] to-[#0F172A] p-6 md:p-8 text-white shadow-elevated">
        {/* Subtle decorative gradient orbs */}
        <div className="pointer-events-none absolute -right-16 -top-16 h-64 w-64 rounded-full bg-[#6366F1]/25 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-20 left-1/3 h-64 w-64 rounded-full bg-[#06B6D4]/20 blur-3xl" />

        <div className="relative z-10 flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-2xl">
            <div className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3 py-1 text-[11px] font-semibold text-cyan-200 backdrop-blur">
              <Calendar className="h-3.5 w-3.5" />
              <span>
                {s.activeDay}, {s.activeDate} · {s.academicYear}
              </span>
            </div>
            <h1 className="mt-3 text-2xl sm:text-3xl font-bold tracking-tight">
              Good afternoon, <span className="bg-gradient-to-r from-[#818CF8] via-[#C084FC] to-[#22D3EE] bg-clip-text text-transparent">Academic Coordinator</span>
            </h1>
            <p className="mt-1.5 text-sm text-slate-300 leading-relaxed">
              {s.institutionName} · {s.departmentName}. Describe any disruption below for instant impact analysis and deterministically validated recovery.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              onClick={() => setActivePage('what-if')}
              className="inline-flex items-center gap-2 rounded-xl border border-white/20 bg-white/10 px-4 py-2.5 text-sm font-semibold text-white backdrop-blur transition-all hover:bg-white/20"
            >
              <FlaskConical className="h-4 w-4 text-cyan-300" />
              What-If Lab
            </button>
            <button onClick={() => setActivePage('ai-recovery')} className="btn-primary py-2.5 px-5">
              <Sparkles className="h-4 w-4" />
              Report Disruption
            </button>
          </div>
        </div>

        {/* Inline Natural-Language Command Bar */}
        <form onSubmit={handleQuickSubmit} className="relative z-10 mt-6 flex flex-col gap-2.5 sm:flex-row">
          <div className="relative flex-1">
            <Zap className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-cyan-300" />
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder='Describe a disruption, e.g. "Patil sir is on leave after 11 AM."'
              className="w-full rounded-xl border border-white/15 bg-white/10 pl-10 pr-4 py-2.5 text-sm text-white placeholder:text-slate-400 backdrop-blur focus:border-cyan-400 focus:bg-white/15 focus:outline-none focus:ring-4 focus:ring-indigo-500/25 transition-all"
            />
          </div>
          <button type="submit" disabled={!input.trim()} className="btn-emerald shrink-0 px-5 py-2.5">
            <Send className="h-4 w-4" />
            Analyse &amp; Recover
          </button>
        </form>

        <div className="relative z-10 mt-3.5 flex flex-wrap items-center gap-2">
          <span className="text-[11px] font-medium text-slate-400">Quick demo:</span>
          {QUICK_SCENARIOS.map((prompt) => (
            <button
              key={prompt}
              type="button"
              onClick={() => launchRecovery(prompt)}
              className="rounded-full border border-white/15 bg-white/5 px-3 py-1 text-[11px] font-medium text-slate-200 transition-all hover:border-indigo-400 hover:bg-indigo-500/30 hover:text-white"
            >
              {prompt}
            </button>
          ))}
        </div>
      </div>

      {/* 4 Colourful KPI Metric Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {kpiCards.map((kpi, idx) => {
          const Icon = kpi.icon;
          return (
            <motion.div
              key={kpi.label}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: idx * 0.05, duration: 0.25 }}
              className={`card card-hover relative overflow-hidden p-5 bg-gradient-to-br ${kpi.tint} ${kpi.accentBorder}`}
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <span className="text-xs font-semibold text-ink-muted">{kpi.label}</span>
                  <div className="mt-2 text-3xl font-bold tracking-tight text-ink tabular-nums">
                    {kpi.value}
                  </div>
                </div>
                <div
                  className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br ${kpi.iconGrad} text-white shadow-md`}
                >
                  <Icon className="h-5 w-5" />
                </div>
              </div>
              <p className="mt-3 text-xs text-ink-secondary">{kpi.subtitle}</p>
            </motion.div>
          );
        })}
      </div>

      {/* Middle Row: Resource Utilization Chart + AI System Status Panel */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        <div className="card p-5 lg:col-span-2">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
            <div>
              <h2 className="text-base font-bold text-ink">Faculty Workload Distribution</h2>
              <p className="text-xs text-ink-muted">Live weekly utilization (%) computed from active timetable sessions</p>
            </div>
            <button
              onClick={() => setActivePage('resources')}
              className="inline-flex items-center gap-1 text-xs font-semibold text-brand-indigo hover:text-brand-violet transition-colors"
            >
              Resource Heatmap
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
          <div className="h-60 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={teacherChartData} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
                <CartesianGrid
                  strokeDasharray="3 3"
                  stroke={theme === 'dark' ? '#1F2937' : '#E5E7EB'}
                  vertical={false}
                />
                <XAxis
                  dataKey="name"
                  tick={{ fontSize: 11, fill: theme === 'dark' ? '#94A3B8' : '#6B7280' }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  unit="%"
                  domain={[0, 100]}
                  tick={{ fontSize: 11, fill: theme === 'dark' ? '#94A3B8' : '#6B7280' }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  cursor={{ fill: theme === 'dark' ? 'rgba(99,102,241,0.08)' : 'rgba(99,102,241,0.06)' }}
                  contentStyle={{
                    backgroundColor: theme === 'dark' ? '#111827' : '#FFFFFF',
                    borderColor: theme === 'dark' ? '#1F2937' : '#E5E7EB',
                    borderRadius: '12px',
                    fontSize: '12px',
                    boxShadow: '0 10px 25px rgba(17,24,39,0.12)',
                  }}
                />
                <Bar dataKey="util" name="Utilization" radius={[8, 8, 0, 0]} maxBarSize={38}>
                  {teacherChartData.map((_, index) => (
                    <Cell key={`cell-${index}`} fill={BAR_COLORS[index % BAR_COLORS.length]} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* AI System Status Panel */}
        <div className="card p-5 flex flex-col justify-between bg-gradient-to-br from-[#F5F3FF] via-surface to-[#ECFEFF]/60 dark:from-[#172033] dark:via-[#111827] dark:to-[#0F2430]">
          <div>
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-[#6366F1] to-[#8B5CF6] text-white shadow-glow">
                  <Cpu className="h-4 w-4" />
                </div>
                <div>
                  <h2 className="text-sm font-bold text-ink">AI System Status</h2>
                  <p className="text-[11px] text-ink-muted">Hybrid Deterministic Architecture</p>
                </div>
              </div>
              <StatusBadge tone={dashboard.validation.isValid ? 'success' : 'danger'} dot>
                {dashboard.validation.isValid ? 'Healthy' : 'Alert'}
              </StatusBadge>
            </div>

            <div className="mt-5 space-y-3 text-xs">
              <div className="flex items-center justify-between rounded-xl border border-line bg-surface/80 px-3.5 py-2.5">
                <span className="text-ink-secondary">NLU Parser Mode</span>
                <span className="font-semibold text-brand-indigo">
                  {aiMode === 'gemini' ? 'Gemini API' : 'Offline Rule-Based'}
                </span>
              </div>
              <div className="flex items-center justify-between rounded-xl border border-line bg-surface/80 px-3.5 py-2.5">
                <span className="text-ink-secondary">Constraint Solver</span>
                <span className="font-semibold text-emerald-600 dark:text-emerald-400">Backtracking CSP</span>
              </div>
              <div className="flex items-center justify-between rounded-xl border border-line bg-surface/80 px-3.5 py-2.5">
                <span className="text-ink-secondary">Active Version</span>
                <span className="font-mono font-semibold text-ink">{m.currentVersion}</span>
              </div>
              <div className="flex items-center justify-between rounded-xl border border-line bg-surface/80 px-3.5 py-2.5">
                <span className="text-ink-secondary">Hard Checks Passed</span>
                <span className="font-semibold text-ink tabular-nums">
                  {dashboard.validation.checksPassed.length} / 6
                </span>
              </div>
            </div>
          </div>

          <div className="mt-5 flex items-center gap-2 text-[11px] text-ink-muted">
            <Clock className="h-3.5 w-3.5 text-brand-cyan" />
            <span>Working hours: {s.dayStart}–{s.dayEnd} (Lunch {s.lunchStart}–{s.lunchEnd})</span>
          </div>
        </div>
      </div>

      {/* Bottom Row: Colourful Upcoming Sessions + Recent Recovery Activity */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        <div className="card lg:col-span-2 overflow-hidden">
          <div className="flex items-center justify-between border-b border-line px-5 py-4">
            <div>
              <h2 className="text-base font-bold text-ink">
                Today&apos;s Timetable Overview ({s.activeDay})
              </h2>
              <p className="text-xs text-ink-muted tabular-nums">
                {m.todaySessions} scheduled sessions across {timetable.classes.length} divisions
              </p>
            </div>
            <button
              onClick={() => setActivePage('live-timetable')}
              className="inline-flex items-center gap-1 rounded-lg bg-brand-indigo/10 px-3 py-1.5 text-xs font-semibold text-brand-indigo hover:bg-brand-indigo/20 transition-colors"
            >
              Full Calendar
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
          <div className="grid grid-cols-1 gap-2.5 p-4 sm:grid-cols-2">
            {dashboard.todayPreview.slice(0, 8).map((ses) => {
              const t = teacherMap.get(ses.teacherId);
              const r = roomMap.get(ses.roomId);
              const st = getSubjectTheme(ses.subject);
              return (
                <div
                  key={ses.id}
                  onClick={() => setActivePage('live-timetable')}
                  className={`relative overflow-hidden cursor-pointer rounded-xl border p-3.5 pl-4 transition-all hover:-translate-y-0.5 hover:shadow-card ${st.bg} ${st.border}`}
                >
                  <span className={`absolute left-0 top-0 bottom-0 w-1 ${st.accent}`} />
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className={`text-sm font-bold truncate ${st.text}`}>{ses.subject}</span>
                        {ses.sessionType === 'lab' && (
                          <span className={`rounded-full px-1.5 py-0.5 text-[9px] font-bold uppercase ${st.pillBg} ${st.pillText}`}>
                            Lab
                          </span>
                        )}
                      </div>
                      <div className="mt-1 text-xs text-ink-secondary truncate">
                        {ses.classId} · {t ? t.name : ses.teacherId} · {r ? r.roomName : ses.roomId}
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <div className="text-[11px] font-bold text-ink tabular-nums">
                        {ses.startTime}
                      </div>
                      {ses.status === 'modified' ? (
                        <span className="mt-0.5 inline-block rounded-full bg-amber-500 px-1.5 py-0.5 text-[9px] font-bold text-white">
                          Updated
                        </span>
                      ) : (
                        <span className="text-[10px] text-ink-muted tabular-nums">{ses.endTime}</span>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="card flex flex-col">
          <div className="flex items-center justify-between border-b border-line px-5 py-4">
            <div className="flex items-center gap-2">
              <Activity className="h-4 w-4 text-brand-violet" />
              <h2 className="text-base font-bold text-ink">Recent Activity</h2>
            </div>
            <button
              onClick={() => setActivePage('history')}
              className="text-xs font-semibold text-brand-indigo hover:text-brand-violet"
            >
              Timeline
            </button>
          </div>
          <div className="divide-y divide-line flex-1">
            {dashboard.recentActivity.length === 0 ? (
              <div className="p-5 text-xs text-ink-muted">No operations recorded yet.</div>
            ) : (
              dashboard.recentActivity.slice(0, 6).map((act) => {
                const dotColor =
                  act.category === 'approval'
                    ? 'bg-emerald-500'
                    : act.category === 'disruption'
                    ? 'bg-amber-500'
                    : act.category === 'rejection'
                    ? 'bg-rose-500'
                    : 'bg-indigo-500';
                return (
                  <div key={act.id} className="px-5 py-3.5 hover:bg-surface-hover/50 transition-colors">
                    <div className="flex items-center justify-between gap-2">
                      <span className="flex items-center gap-2 text-xs font-semibold text-ink">
                        <span className={`h-2 w-2 rounded-full ${dotColor}`} />
                        {act.action}
                      </span>
                      <span className="text-[10px] font-medium text-ink-muted tabular-nums">
                        {act.timestamp.slice(11, 16)}
                      </span>
                    </div>
                    <p className="mt-1 pl-4 text-xs text-ink-muted line-clamp-2 leading-relaxed">
                      {act.summary}
                    </p>
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
