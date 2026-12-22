import React, { useMemo } from 'react';
import { FlaskConical, MapPin, User, Sparkles, AlertTriangle } from 'lucide-react';
import type { AcademicClass, Room, Session, Teacher } from '../types';
import { getSubjectTheme } from '../utils/subjectColors';

const HOURS = ['09:00', '10:00', '11:00', '12:00', '14:00', '15:00', '16:00'];
const HOUR_END: Record<string, string> = {
  '09:00': '10:00',
  '10:00': '11:00',
  '11:00': '12:00',
  '12:00': '13:00',
  '14:00': '15:00',
  '15:00': '16:00',
  '16:00': '17:00',
};

function toMin(t: string): number {
  const [h, m] = t.split(':').map(Number);
  return h * 60 + m;
}

export function TimetableGrid({
  sessions,
  teachers,
  rooms,
  classes,
  day,
  affectedIds,
  proposedIds,
  compact = false,
  onSelectSession,
}: {
  sessions: Session[];
  teachers: Teacher[];
  rooms: Room[];
  classes: AcademicClass[];
  day: string;
  affectedIds?: Set<string>;
  proposedIds?: Set<string>;
  compact?: boolean;
  onSelectSession?: (session: Session) => void;
}) {
  const teacherMap = useMemo(() => new Map(teachers.map((t) => [t.id, t])), [teachers]);
  const roomMap = useMemo(() => new Map(rooms.map((r) => [r.id, r])), [rooms]);
  const daySessions = useMemo(() => sessions.filter((s) => s.day === day), [sessions, day]);

  return (
    <div className="overflow-x-auto rounded-2xl border border-line bg-surface shadow-card">
      <table className="w-full min-w-[760px] border-collapse table-fixed">
        <thead>
          <tr className="border-b border-line bg-gradient-to-r from-[#F5F3FF] via-surface to-[#ECFEFF]/60 dark:from-[#172033] dark:via-[#111827] dark:to-[#0F2430]">
            <th className="w-24 px-3.5 py-3 text-left text-[11px] font-bold uppercase tracking-wider text-ink-muted">
              Time
            </th>
            {classes.map((c) => (
              <th
                key={c.id}
                className="border-l border-line px-3.5 py-3 text-left text-xs font-bold text-ink"
              >
                <div className="flex items-center justify-between gap-2">
                  <span>{c.id}</span>
                  <span className="rounded-full bg-indigo-500/10 px-2 py-0.5 text-[10px] font-semibold text-indigo-600 dark:text-indigo-300 tabular-nums">
                    {c.studentCount}
                  </span>
                </div>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {HOURS.map((hour) => {
            const slotStart = toMin(hour);
            const showLunchBanner = hour === '14:00';

            return (
              <React.Fragment key={hour}>
                {showLunchBanner && (
                  <tr className="border-b border-line bg-surface-muted/70">
                    <td
                      colSpan={classes.length + 1}
                      className="px-3 py-1.5 text-center text-[10px] font-bold uppercase tracking-[0.2em] text-indigo-500/80 dark:text-indigo-300/80"
                    >
                      13:00 – 14:00 · Lunch Break
                    </td>
                  </tr>
                )}
                <tr className="border-b border-line last:border-b-0">
                  <td className="px-3.5 py-3 align-top tabular-nums">
                    <div className="text-xs font-bold text-ink">{hour}</div>
                    <div className="text-[10px] font-medium text-ink-muted">{HOUR_END[hour]}</div>
                  </td>
                  {classes.map((c) => {
                    const hit = daySessions.find(
                      (s) => s.classId === c.id && toMin(s.startTime) <= slotStart && slotStart < toMin(s.endTime)
                    );
                    if (!hit) {
                      return (
                        <td key={c.id} className="border-l border-line p-1.5 align-top">
                          <div
                            className={`${compact ? 'h-14' : 'h-[76px]'} rounded-xl border border-dashed border-line/80 bg-canvas/40 flex items-center justify-center text-[10px] font-medium text-ink-muted/60`}
                          >
                            Open
                          </div>
                        </td>
                      );
                    }

                    const startsHere = toMin(hit.startTime) === slotStart;
                    if (!startsHere) return null;
                    const durationHours = Math.max(1, Math.round((toMin(hit.endTime) - toMin(hit.startTime)) / 60));
                    const st = getSubjectTheme(hit.subject);
                    const t = teacherMap.get(hit.teacherId);
                    const r = roomMap.get(hit.roomId);

                    const isCancelled = hit.status === 'cancelled';
                    const isProposed = proposedIds?.has(hit.id);
                    const isAffected = affectedIds?.has(hit.id);
                    const isModified = hit.status === 'modified' && !isProposed && !isAffected;

                    let cardCls = `${st.bg} ${st.border} ${st.text}`;
                    let stripeCls = st.accent;
                    let badgeNode: React.ReactNode = null;

                    if (isCancelled) {
                      cardCls = 'bg-rose-50/90 border-rose-300 text-rose-900/70 line-through dark:bg-rose-950/35 dark:border-rose-800/70 dark:text-rose-200/70';
                      stripeCls = 'bg-rose-500';
                      badgeNode = (
                        <span className="inline-flex items-center gap-0.5 rounded-full bg-rose-500 px-1.5 py-0.5 text-[9px] font-bold uppercase text-white">
                          Cancelled
                        </span>
                      );
                    } else if (isProposed) {
                      cardCls = 'bg-gradient-to-br from-emerald-50 to-cyan-50 border-emerald-400 ring-2 ring-emerald-400/30 text-emerald-950 dark:from-emerald-950/60 dark:to-cyan-950/50 dark:border-emerald-500 dark:text-emerald-50';
                      stripeCls = 'bg-gradient-to-b from-emerald-500 to-cyan-500';
                      badgeNode = (
                        <span className="inline-flex items-center gap-0.5 rounded-full bg-gradient-to-r from-emerald-500 to-cyan-500 px-1.5 py-0.5 text-[9px] font-bold uppercase text-white">
                          <Sparkles className="h-2.5 w-2.5" /> Proposed
                        </span>
                      );
                    } else if (isAffected) {
                      cardCls = 'bg-rose-50 border-rose-400 ring-2 ring-rose-400/30 text-rose-950 dark:bg-rose-950/50 dark:border-rose-600 dark:text-rose-50';
                      stripeCls = 'bg-rose-500';
                      badgeNode = (
                        <span className="inline-flex items-center gap-0.5 rounded-full bg-rose-500 px-1.5 py-0.5 text-[9px] font-bold uppercase text-white">
                          <AlertTriangle className="h-2.5 w-2.5" /> Impacted
                        </span>
                      );
                    } else if (isModified) {
                      cardCls = 'bg-amber-50/95 border-amber-400 ring-1 ring-amber-400/30 text-amber-950 dark:bg-amber-950/40 dark:border-amber-600 dark:text-amber-50';
                      stripeCls = 'bg-amber-500';
                      badgeNode = (
                        <span className="inline-flex items-center rounded-full bg-amber-500 px-1.5 py-0.5 text-[9px] font-bold uppercase text-white">
                          Updated
                        </span>
                      );
                    }

                    return (
                      <td key={c.id} rowSpan={durationHours} className="border-l border-line p-1.5 align-top">
                        <button
                          type="button"
                          onClick={() => onSelectSession?.(hit)}
                          className={`group relative overflow-hidden w-full h-full ${
                            durationHours === 2
                              ? compact
                                ? 'min-h-[118px]'
                                : 'min-h-[158px]'
                              : compact
                              ? 'min-h-[58px]'
                              : 'min-h-[76px]'
                          } rounded-xl border pl-3 pr-2.5 py-2 text-left transition-all duration-200 flex flex-col justify-between ${cardCls} ${
                            onSelectSession ? 'cursor-pointer hover:-translate-y-0.5 hover:shadow-card' : 'cursor-default'
                          }`}
                        >
                          <span className={`absolute left-0 top-0 bottom-0 w-1 ${stripeCls}`} />
                          <div className="flex items-start justify-between gap-1.5">
                            <span className={`font-bold leading-snug ${compact ? 'text-xs' : 'text-[13px]'}`}>
                              {hit.subject}
                            </span>
                            {badgeNode ? (
                              <div className="shrink-0">{badgeNode}</div>
                            ) : hit.sessionType === 'lab' ? (
                              <span className={`inline-flex shrink-0 items-center gap-0.5 rounded-full px-1.5 py-0.5 text-[9px] font-bold uppercase ${st.pillBg} ${st.pillText}`}>
                                <FlaskConical className="h-2.5 w-2.5" /> Lab
                              </span>
                            ) : null}
                          </div>

                          <div className="mt-2 space-y-0.5 text-[11px] opacity-80">
                            <div className="flex items-center gap-1.5 truncate font-medium">
                              <User className="h-3 w-3 shrink-0 opacity-70" />
                              <span className="truncate">{t ? t.name : hit.teacherId}</span>
                            </div>
                            <div className="flex items-center gap-1.5 truncate">
                              <MapPin className="h-3 w-3 shrink-0 opacity-70" />
                              <span className="truncate">{r ? r.roomName : hit.roomId}</span>
                              {durationHours > 1 && (
                                <span className="ml-auto rounded-full bg-black/5 dark:bg-white/10 px-1.5 py-0.2 text-[9px] font-bold tabular-nums">
                                  {durationHours}h
                                </span>
                              )}
                            </div>
                          </div>
                        </button>
                      </td>
                    );
                  })}
                </tr>
              </React.Fragment>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
