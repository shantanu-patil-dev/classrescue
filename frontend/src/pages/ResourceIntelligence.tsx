import { useEffect, useMemo, useState } from 'react';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid, Cell } from 'recharts';
import { Users, Building2, FlaskConical, Search, Activity } from 'lucide-react';
import { api } from '../api';
import { useApp } from '../context/AppContext';
import { StatusBadge } from '../components/StatusBadge';
import type { ResourceIntelligenceData } from '../types';

const CHART_COLORS = ['#6366F1', '#8B5CF6', '#06B6D4', '#10B981', '#F59E0B', '#EC4899', '#3B82F6', '#14B8A6', '#F43F5E'];

export function ResourceIntelligence() {
  const { dashboard, theme } = useApp();
  const [data, setData] = useState<ResourceIntelligenceData | null>(null);
  const [tab, setTab] = useState<'faculty' | 'rooms'>('faculty');
  const [search, setSearch] = useState('');
  const [selectedId, setSelectedId] = useState<string | null>(null);

  useEffect(() => {
    void api.getResources().then(setData);
  }, [dashboard?.metrics.currentVersion]);

  const filteredTeachers = useMemo(() => {
    if (!data) return [];
    const q = search.trim().toLowerCase();
    if (!q) return data.teacherMatrix;
    return data.teacherMatrix.filter(
      (t) => t.name.toLowerCase().includes(q) || t.subjects.join(' ').toLowerCase().includes(q)
    );
  }, [data, search]);

  const filteredRooms = useMemo(() => {
    if (!data) return [];
    const q = search.trim().toLowerCase();
    if (!q) return data.roomMatrix;
    return data.roomMatrix.filter(
      (r) =>
        r.roomName.toLowerCase().includes(q) ||
        r.roomType.toLowerCase().includes(q) ||
        r.equipment.join(' ').toLowerCase().includes(q)
    );
  }, [data, search]);

  if (!data) {
    return <div className="h-72 animate-pulse rounded-2xl bg-surface-muted" />;
  }

  const chartData =
    tab === 'faculty'
      ? filteredTeachers.map((t) => ({ name: t.name.replace('Prof. ', ''), utilization: t.utilizationPct }))
      : filteredRooms.map((r) => ({ name: r.roomName, utilization: r.utilizationPct }));

  const cellClasses = (state: 'free' | 'busy' | 'unavailable') => {
    if (state === 'free') {
      return 'bg-emerald-500/12 text-emerald-700 border-emerald-300/80 dark:bg-emerald-950/45 dark:text-emerald-300 dark:border-emerald-800/60';
    }
    if (state === 'unavailable') {
      return 'bg-rose-500/12 text-rose-700 border-rose-300/80 dark:bg-rose-950/45 dark:text-rose-300 dark:border-rose-800/60';
    }
    return 'bg-amber-500/10 text-amber-800 border-amber-200/90 dark:bg-amber-950/35 dark:text-amber-300 dark:border-amber-800/60';
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
        <div>
          <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-brand-violet">
            <Activity className="h-3.5 w-3.5" />
            Live Monitoring
          </div>
          <h1 className="mt-1 text-2xl sm:text-3xl font-bold tracking-tight text-ink">Resource Intelligence</h1>
          <p className="mt-1 text-sm text-ink-secondary">
            Real-time availability heatmaps ({data.activeDay}, {data.activeDate}), workloads, and lab capacity.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-3.5 w-3.5 text-ink-muted" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={tab === 'faculty' ? 'Filter faculty or subject…' : 'Filter room or equipment…'}
              className="input-field pl-8 py-1.5 text-xs w-52"
            />
          </div>

          <div className="inline-flex rounded-xl border border-line bg-surface-muted p-1">
            <button
              onClick={() => {
                setTab('faculty');
                setSelectedId(null);
              }}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-all ${
                tab === 'faculty'
                  ? 'bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] text-white shadow-sm'
                  : 'text-ink-muted hover:text-ink'
              }`}
            >
              <Users className="h-3.5 w-3.5" /> Faculty ({data.teachers.length})
            </button>
            <button
              onClick={() => {
                setTab('rooms');
                setSelectedId(null);
              }}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-all ${
                tab === 'rooms'
                  ? 'bg-gradient-to-r from-[#06B6D4] to-[#6366F1] text-white shadow-sm'
                  : 'text-ink-muted hover:text-ink'
              }`}
            >
              <Building2 className="h-3.5 w-3.5" /> Venues ({data.rooms.length})
            </button>
          </div>
        </div>
      </div>

      {/* Availability Heatmap */}
      <div className="card p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-bold text-ink">
              {tab === 'faculty' ? 'Faculty Availability Heatmap' : 'Classroom & Laboratory Heatmap'} ({data.activeDay})
            </h2>
            <p className="text-xs text-ink-muted">Click any row to highlight it across the matrix.</p>
          </div>
          <div className="flex flex-wrap items-center gap-3 text-[11px] font-medium text-ink-secondary">
            <span className="flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-emerald-500" /> Available
            </span>
            <span className="flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-amber-500" /> Occupied / Limited
            </span>
            <span className="flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-rose-500" /> Unavailable
            </span>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[780px] border-separate border-spacing-1.5">
            <thead>
              <tr>
                <th className="w-48 px-2 py-1.5 text-left text-[11px] font-bold uppercase tracking-wider text-ink-muted">
                  {tab === 'faculty' ? 'Faculty' : 'Venue'}
                </th>
                {data.slots.map((sl) => (
                  <th key={sl} className="px-1 py-1.5 text-center text-[10px] font-bold text-ink-muted tabular-nums">
                    {sl.replace('-', '–')}
                  </th>
                ))}
                <th className="w-20 px-2 py-1.5 text-right text-[11px] font-bold uppercase tracking-wider text-ink-muted">
                  Free
                </th>
              </tr>
            </thead>
            <tbody>
              {tab === 'faculty'
                ? filteredTeachers.map((row) => {
                    const isSel = selectedId === row.id;
                    return (
                      <tr
                        key={row.id}
                        onClick={() => setSelectedId(isSel ? null : row.id)}
                        className={`cursor-pointer transition-colors ${isSel ? 'bg-indigo-500/10' : ''}`}
                      >
                        <td className="rounded-xl px-2.5 py-2 text-xs">
                          <div className={`font-bold ${isSel ? 'text-brand-indigo' : 'text-ink'}`}>{row.name}</div>
                          <div className="text-[10px] text-ink-muted truncate">{row.subjects.join(', ')}</div>
                        </td>
                        {row.slots.map((sl) => (
                          <td key={sl.slot} className="p-0">
                            <div
                              title={`${row.name} (${sl.slot}): ${sl.label}`}
                              className={`rounded-xl border px-1.5 py-2 text-center text-[10px] font-bold truncate transition-transform hover:scale-[1.03] ${cellClasses(sl.state)}`}
                            >
                              {sl.state === 'free' ? 'Free' : sl.state === 'unavailable' ? 'Leave' : sl.label.split(' · ')[0]}
                            </div>
                          </td>
                        ))}
                        <td className="px-2 py-2 text-right text-xs font-bold text-emerald-600 dark:text-emerald-400 tabular-nums">
                          {row.freeToday}h
                        </td>
                      </tr>
                    );
                  })
                : filteredRooms.map((row) => {
                    const isSel = selectedId === row.id;
                    return (
                      <tr
                        key={row.id}
                        onClick={() => setSelectedId(isSel ? null : row.id)}
                        className={`cursor-pointer transition-colors ${isSel ? 'bg-indigo-500/10' : ''}`}
                      >
                        <td className="rounded-xl px-2.5 py-2 text-xs">
                          <div className={`flex items-center gap-1.5 font-bold ${isSel ? 'text-brand-indigo' : 'text-ink'}`}>
                            {row.roomType === 'lab' && <FlaskConical className="h-3.5 w-3.5 text-brand-cyan" />}
                            {row.roomName}
                          </div>
                          <div className="text-[10px] text-ink-muted tabular-nums">
                            Cap {row.capacity} · {row.roomType === 'lab' ? 'Lab' : 'Lecture'}
                          </div>
                        </td>
                        {row.slots.map((sl) => (
                          <td key={sl.slot} className="p-0">
                            <div
                              title={`${row.roomName} (${sl.slot}): ${sl.label}`}
                              className={`rounded-xl border px-1.5 py-2 text-center text-[10px] font-bold truncate transition-transform hover:scale-[1.03] ${cellClasses(sl.state)}`}
                            >
                              {sl.state === 'free' ? 'Free' : sl.state === 'unavailable' ? 'Down' : sl.label.split(' · ')[0]}
                            </div>
                          </td>
                        ))}
                        <td className="px-2 py-2 text-right text-xs font-bold text-emerald-600 dark:text-emerald-400 tabular-nums">
                          {row.freeToday}h
                        </td>
                      </tr>
                    );
                  })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Utilization Bar Chart */}
      <div className="card p-5">
        <h2 className="text-base font-bold text-ink">
          Weekly {tab === 'faculty' ? 'Faculty Workload' : 'Venue Utilization'} (%)
        </h2>
        <p className="text-xs text-ink-muted mb-4">
          Derived directly from scheduled hours in the live validated timetable.
        </p>
        <div className="h-64 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={chartData} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke={theme === 'dark' ? '#1F2937' : '#E5E7EB'} vertical={false} />
              <XAxis dataKey="name" tick={{ fontSize: 11, fill: theme === 'dark' ? '#94A3B8' : '#6B7280' }} axisLine={false} tickLine={false} />
              <YAxis unit="%" domain={[0, 100]} tick={{ fontSize: 11, fill: theme === 'dark' ? '#94A3B8' : '#6B7280' }} axisLine={false} tickLine={false} />
              <Tooltip
                cursor={{ fill: theme === 'dark' ? 'rgba(99,102,241,0.08)' : 'rgba(99,102,241,0.06)' }}
                contentStyle={{
                  backgroundColor: theme === 'dark' ? '#111827' : '#FFFFFF',
                  borderColor: theme === 'dark' ? '#1F2937' : '#E5E7EB',
                  borderRadius: '12px',
                  fontSize: '12px',
                }}
              />
              <Bar dataKey="utilization" name="Utilization" radius={[8, 8, 0, 0]} maxBarSize={44}>
                {chartData.map((_, idx) => (
                  <Cell key={`bar-${idx}`} fill={CHART_COLORS[idx % CHART_COLORS.length]} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Resource Cards Grid */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {tab === 'faculty'
          ? data.teachers.map((t) => {
              const isUnavail = t.unavailableWindows.length > 0;
              const isSel = selectedId === t.id;
              return (
                <div
                  key={t.id}
                  onClick={() => setSelectedId(isSel ? null : t.id)}
                  className={`card card-hover cursor-pointer p-4 ${isSel ? 'ring-2 ring-brand-indigo border-brand-indigo' : ''}`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-3">
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#6366F1] to-[#8B5CF6] text-xs font-bold text-white shadow-sm">
                        {t.shortName.slice(0, 2).toUpperCase()}
                      </div>
                      <div>
                        <div className="text-sm font-bold text-ink">{t.name}</div>
                        <div className="text-[11px] text-ink-muted">{t.department}</div>
                      </div>
                    </div>
                    <StatusBadge tone={isUnavail ? 'danger' : 'success'} dot>
                      {isUnavail ? 'Leave' : 'Available'}
                    </StatusBadge>
                  </div>
                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {t.subjects.map((s) => (
                      <StatusBadge key={s} tone="indigo">{s}</StatusBadge>
                    ))}
                  </div>
                  <div className="mt-3 flex items-center justify-between text-xs text-ink-muted tabular-nums">
                    <span>Weekly Load</span>
                    <span className="font-bold text-ink">{t.workload} / {t.maxWeeklyHours} hrs</span>
                  </div>
                </div>
              );
            })
          : data.rooms.map((r) => {
              const isUnavail = r.unavailableWindows.length > 0;
              const isSel = selectedId === r.id;
              return (
                <div
                  key={r.id}
                  onClick={() => setSelectedId(isSel ? null : r.id)}
                  className={`card card-hover cursor-pointer p-4 ${isSel ? 'ring-2 ring-brand-indigo border-brand-indigo' : ''}`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-3">
                      <div
                        className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-white shadow-sm ${
                          r.roomType === 'lab'
                            ? 'bg-gradient-to-br from-[#06B6D4] to-[#6366F1]'
                            : 'bg-gradient-to-br from-[#8B5CF6] to-[#EC4899]'
                        }`}
                      >
                        {r.roomType === 'lab' ? <FlaskConical className="h-5 w-5" /> : <Building2 className="h-5 w-5" />}
                      </div>
                      <div>
                        <div className="text-sm font-bold text-ink">{r.roomName}</div>
                        <div className="text-[11px] text-ink-muted">
                          {r.building} · {r.floor}
                        </div>
                      </div>
                    </div>
                    <StatusBadge tone={isUnavail ? 'danger' : 'success'} dot>
                      {isUnavail ? 'Down' : 'Active'}
                    </StatusBadge>
                  </div>
                  <div className="mt-3 flex flex-wrap gap-1.5">
                    <StatusBadge tone={r.roomType === 'lab' ? 'cyan' : 'violet'}>
                      {r.roomType === 'lab' ? 'Laboratory' : 'Lecture'} · {r.capacity} seats
                    </StatusBadge>
                  </div>
                  <div className="mt-2.5 text-[11px] text-ink-muted leading-relaxed">
                    {r.equipment.join(' · ')}
                  </div>
                </div>
              );
            })}
      </div>
    </div>
  );
}
