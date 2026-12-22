import { useMemo, useState } from 'react';
import { Calendar, Search, ShieldCheck, AlertTriangle, RefreshCw, Sparkles } from 'lucide-react';
import { AnimatePresence } from 'framer-motion';
import { api } from '../api';
import { useApp } from '../context/AppContext';
import { TimetableGrid } from '../components/TimetableGrid';
import { SessionModal } from '../components/SessionModal';
import { StatusBadge } from '../components/StatusBadge';
import { SUBJECT_LEGEND } from '../utils/subjectColors';
import type { Session } from '../types';

const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export function LiveTimetable() {
  const { timetable, pushToast, refreshAll } = useApp();
  const [viewMode, setViewMode] = useState<'daily' | 'weekly'>('daily');
  const [selectedDay, setSelectedDay] = useState<string>('Tue');
  const [classFilter, setClassFilter] = useState<string>('all');
  const [teacherFilter, setTeacherFilter] = useState<string>('all');
  const [subjectFilter, setSubjectFilter] = useState<string>('all');
  const [search, setSearch] = useState<string>('');
  const [onlyChanged, setOnlyChanged] = useState<boolean>(false);
  const [selectedSession, setSelectedSession] = useState<Session | null>(null);
  const [validating, setValidating] = useState(false);

  const uniqueSubjects = useMemo(() => {
    if (!timetable) return [];
    return Array.from(new Set(timetable.sessions.map((s) => s.subject))).sort();
  }, [timetable]);

  const filteredSessions = useMemo(() => {
    if (!timetable) return [];
    const tMap = new Map(timetable.teachers.map((t) => [t.id, t.name.toLowerCase()]));
    const rMap = new Map(timetable.rooms.map((r) => [r.id, r.roomName.toLowerCase()]));
    const q = search.trim().toLowerCase();

    return timetable.sessions.filter((s) => {
      if (classFilter !== 'all' && s.classId !== classFilter) return false;
      if (teacherFilter !== 'all' && s.teacherId !== teacherFilter) return false;
      if (subjectFilter !== 'all' && s.subject !== subjectFilter) return false;
      if (onlyChanged && s.status === 'scheduled') return false;
      if (q) {
        const hay = `${s.subject} ${s.classId} ${tMap.get(s.teacherId) || ''} ${rMap.get(s.roomId) || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [timetable, classFilter, teacherFilter, subjectFilter, search, onlyChanged]);

  if (!timetable) {
    return <div className="h-72 animate-pulse rounded-2xl bg-surface-muted" />;
  }

  const teacherMap = new Map(timetable.teachers.map((t) => [t.id, t]));
  const roomMap = new Map(timetable.rooms.map((r) => [r.id, r]));
  const classMap = new Map(timetable.classes.map((c) => [c.id, c]));

  const visibleClasses =
    classFilter === 'all' ? timetable.classes : timetable.classes.filter((c) => c.id === classFilter);

  const handleValidate = async () => {
    setValidating(true);
    try {
      const res = await api.validateTimetable();
      await refreshAll();
      if (res.isValid) {
        pushToast({
          type: 'success',
          title: 'Deterministic Validation Passed',
          description: `${res.checkedSessions} active sessions checked — 0 conflicts found.`,
        });
      } else {
        pushToast({
          type: 'error',
          title: `${res.conflicts.length} Conflict(s) Detected`,
          description: res.conflicts[0]?.message,
        });
      }
    } catch (err) {
      pushToast({ type: 'error', title: 'Validation failed', description: String(err) });
    } finally {
      setValidating(false);
    }
  };

  const modifiedCount = timetable.sessions.filter((s) => s.status !== 'scheduled').length;
  const isSatSelected = viewMode === 'daily' && selectedDay === 'Sat';
  const satHasSessions = filteredSessions.some((s) => s.day === 'Sat');

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
        <div>
          <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-brand-indigo">
            <Sparkles className="h-3.5 w-3.5" />
            Timetable Digital Twin
          </div>
          <h1 className="mt-1 text-2xl sm:text-3xl font-bold tracking-tight text-ink">Live Timetable</h1>
          <p className="mt-1 text-sm text-ink-secondary">
            Colour-coded interactive calendar ({timetable.currentVersion}). Click any session to inspect details and baseline diffs.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <StatusBadge tone={timetable.validation.isValid ? 'success' : 'danger'} dot>
            {timetable.validation.isValid ? '0 Clashes Verified' : `${timetable.validation.conflicts.length} Conflicts`}
          </StatusBadge>
          <button onClick={handleValidate} disabled={validating} className="btn-primary py-2 text-xs">
            <RefreshCw className={`h-3.5 w-3.5 ${validating ? 'animate-spin' : ''}`} />
            Validate Schedule
          </button>
        </div>
      </div>

      {/* Filters & Day Navigation */}
      <div className="card p-4 space-y-3.5">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="inline-flex rounded-xl border border-line bg-surface-muted p-1">
              {(['daily', 'weekly'] as const).map((mode) => (
                <button
                  key={mode}
                  onClick={() => setViewMode(mode)}
                  className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold capitalize transition-all ${
                    viewMode === mode
                      ? 'bg-surface text-brand-indigo shadow-subtle'
                      : 'text-ink-muted hover:text-ink'
                  }`}
                >
                  {mode}
                </button>
              ))}
            </div>

            {viewMode === 'daily' && (
              <div className="inline-flex flex-wrap rounded-xl border border-line bg-surface-muted p-1 gap-0.5">
                {DAYS.map((d) => (
                  <button
                    key={d}
                    onClick={() => setSelectedDay(d)}
                    className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-all ${
                      selectedDay === d
                        ? 'bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] text-white shadow-sm'
                        : 'text-ink-secondary hover:text-ink hover:bg-surface/60'
                    }`}
                  >
                    {d}
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="relative w-full lg:w-72">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-ink-muted" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search subject, faculty, or room…"
              className="input-field pl-9 py-2 text-xs"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 border-t border-line pt-3">
          <select
            value={classFilter}
            onChange={(e) => setClassFilter(e.target.value)}
            className="input-field w-auto py-1.5 text-xs font-medium"
          >
            <option value="all">All Divisions</option>
            {timetable.classes.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>

          <select
            value={teacherFilter}
            onChange={(e) => setTeacherFilter(e.target.value)}
            className="input-field w-auto py-1.5 text-xs font-medium"
          >
            <option value="all">All Faculty</option>
            {timetable.teachers.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name}
              </option>
            ))}
          </select>

          <select
            value={subjectFilter}
            onChange={(e) => setSubjectFilter(e.target.value)}
            className="input-field w-auto py-1.5 text-xs font-medium"
          >
            <option value="all">All Subjects</option>
            {uniqueSubjects.map((sub) => (
              <option key={sub} value={sub}>
                {sub}
              </option>
            ))}
          </select>

          <button
            onClick={() => setOnlyChanged((v) => !v)}
            className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition-all ${
              onlyChanged
                ? 'border-amber-400 bg-amber-500 text-white shadow-sm'
                : 'border-line bg-surface text-ink-secondary hover:border-amber-300 hover:text-amber-700'
            }`}
          >
            Disrupted / Updated ({modifiedCount})
          </button>

          {/* Subject Colour Legend */}
          <div className="ml-auto hidden 2xl:flex items-center gap-2.5 text-[10px] font-semibold text-ink-muted">
            {SUBJECT_LEGEND.map((item) => (
              <span key={item.label} className="flex items-center gap-1">
                <span className={`h-2 w-2 rounded-full ${item.color}`} />
                {item.label}
              </span>
            ))}
          </div>
        </div>
      </div>

      {/* Calendar Grid */}
      {isSatSelected && !satHasSessions ? (
        <div className="card p-12 text-center">
          <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-indigo-500/10 text-brand-indigo">
            <Calendar className="h-6 w-6" />
          </div>
          <h3 className="text-base font-bold text-ink">No Regular Sessions Scheduled on Saturday</h3>
          <p className="mx-auto mt-1 max-w-md text-xs text-ink-muted">
            Working days are configured as Monday–Friday in Settings. Saturday remains open for extra lectures, workshops, or make-up sessions.
          </p>
        </div>
      ) : viewMode === 'daily' ? (
        <TimetableGrid
          sessions={filteredSessions}
          teachers={timetable.teachers}
          rooms={timetable.rooms}
          classes={visibleClasses}
          day={selectedDay}
          onSelectSession={setSelectedSession}
        />
      ) : (
        <div className="space-y-6">
          {DAYS.filter((d) => d !== 'Sat' || satHasSessions).map((day) => {
            const count = filteredSessions.filter((s) => s.day === day).length;
            return (
              <div key={day} className="space-y-2.5">
                <div className="flex items-center gap-2">
                  <span className="inline-flex h-7 items-center rounded-lg bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] px-3 text-xs font-bold text-white shadow-sm">
                    {day}
                  </span>
                  <span className="text-xs font-medium text-ink-muted tabular-nums">{count} sessions</span>
                </div>
                <TimetableGrid
                  sessions={filteredSessions}
                  teachers={timetable.teachers}
                  rooms={timetable.rooms}
                  classes={visibleClasses}
                  day={day}
                  compact
                  onSelectSession={setSelectedSession}
                />
              </div>
            );
          })}
        </div>
      )}

      {/* Independent Validation Checks Banner */}
      <div className="card p-4 bg-gradient-to-r from-emerald-50/70 via-surface to-cyan-50/50 dark:from-emerald-950/25 dark:via-surface dark:to-cyan-950/20">
        <div className="flex flex-wrap items-center gap-2">
          {timetable.validation.isValid ? (
            <ShieldCheck className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
          ) : (
            <AlertTriangle className="h-4 w-4 text-rose-600" />
          )}
          <span className="text-xs font-bold text-ink">Independent Constraint Validation:</span>
          {timetable.validation.checksPassed.map((chk) => (
            <StatusBadge key={chk} tone="success">
              {chk}
            </StatusBadge>
          ))}
        </div>
      </div>

      <AnimatePresence>
        {selectedSession && (
          <SessionModal
            session={selectedSession}
            teacher={teacherMap.get(selectedSession.teacherId)}
            room={roomMap.get(selectedSession.roomId)}
            academicClass={classMap.get(selectedSession.classId)}
            onClose={() => setSelectedSession(null)}
          />
        )}
      </AnimatePresence>
    </div>
  );
}
