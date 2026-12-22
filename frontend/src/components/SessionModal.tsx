import { motion } from 'framer-motion';
import { Calendar, Clock, MapPin, User, FlaskConical, BookOpen, X, ArrowRight, History } from 'lucide-react';
import type { AcademicClass, Room, Session, Teacher } from '../types';
import { StatusBadge } from './StatusBadge';
import { getSubjectTheme } from '../utils/subjectColors';

export function SessionModal({
  session,
  teacher,
  room,
  academicClass,
  onClose,
}: {
  session: Session;
  teacher?: Teacher;
  room?: Room;
  academicClass?: AcademicClass;
  onClose: () => void;
}) {
  const snap = session.originalSnapshot;
  const st = getSubjectTheme(session.subject);

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0B1120]/60 p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.94, y: 12 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.95, y: 8 }}
        transition={{ duration: 0.2 }}
        className="w-full max-w-md overflow-hidden rounded-2xl border border-line bg-surface shadow-elevated"
        onClick={(e) => e.stopPropagation()}
      >
        <div className={`h-2 w-full ${st.accent}`} />
        <div className="p-5">
          <div className="flex items-start justify-between gap-3">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <StatusBadge tone={session.sessionType === 'lab' ? 'cyan' : 'indigo'}>
                  {session.sessionType === 'lab' ? 'Laboratory' : 'Lecture'}
                </StatusBadge>
                {session.status === 'modified' && (
                  <StatusBadge tone="warning" dot>
                    Updated by Recovery
                  </StatusBadge>
                )}
                {session.status === 'cancelled' && (
                  <StatusBadge tone="danger" dot>
                    Cancelled
                  </StatusBadge>
                )}
              </div>
              <h3 className="mt-3 text-xl font-bold tracking-tight text-ink">{session.subject}</h3>
              <p className="text-xs text-ink-muted">
                {academicClass ? academicClass.name : session.classId} · Session {session.id}
              </p>
            </div>
            <button
              onClick={onClose}
              className="rounded-xl p-1.5 text-ink-muted hover:bg-surface-hover hover:text-ink transition-colors"
              aria-label="Close session details"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="mt-4 space-y-2.5 rounded-xl border border-line bg-surface-muted/60 p-4 text-sm">
            <div className="flex items-center gap-3 text-ink-secondary">
              <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-indigo-500/10 text-indigo-600 dark:text-indigo-400">
                <Calendar className="h-3.5 w-3.5" />
              </div>
              <span className="font-medium text-ink">
                {session.day}, {session.date}
              </span>
            </div>
            <div className="flex items-center gap-3 text-ink-secondary tabular-nums">
              <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-violet-500/10 text-violet-600 dark:text-violet-400">
                <Clock className="h-3.5 w-3.5" />
              </div>
              <span className="font-medium text-ink">
                {session.startTime} – {session.endTime}
              </span>
            </div>
            <div className="flex items-center gap-3 text-ink-secondary">
              <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-cyan-500/10 text-cyan-600 dark:text-cyan-400">
                <User className="h-3.5 w-3.5" />
              </div>
              <div>
                <span className="font-medium text-ink">{teacher ? teacher.name : session.teacherId}</span>
                {teacher && <span className="block text-[11px] text-ink-muted">{teacher.department}</span>}
              </div>
            </div>
            <div className="flex items-center gap-3 text-ink-secondary">
              <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
                <MapPin className="h-3.5 w-3.5" />
              </div>
              <div>
                <span className="font-medium text-ink">{room ? room.roomName : session.roomId}</span>
                {room && (
                  <span className="block text-[11px] text-ink-muted">
                    Capacity {room.capacity} · {room.building}
                  </span>
                )}
              </div>
            </div>
            <div className="flex items-center gap-3 text-ink-secondary">
              <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-amber-500/10 text-amber-600 dark:text-amber-400">
                {session.sessionType === 'lab' ? (
                  <FlaskConical className="h-3.5 w-3.5" />
                ) : (
                  <BookOpen className="h-3.5 w-3.5" />
                )}
              </div>
              <span className="text-xs text-ink-secondary">
                {academicClass ? `${academicClass.studentCount} students` : '—'}
                {session.requiredEquipment?.length > 0 && (
                  <span className="text-ink-muted"> · Requires: {session.requiredEquipment.join(', ')}</span>
                )}
              </span>
            </div>
          </div>

          {snap && (
            <div className="mt-4 rounded-xl border border-amber-200 dark:border-amber-800/60 bg-amber-50/70 dark:bg-amber-950/30 p-3.5">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-amber-800 dark:text-amber-300">
                <History className="h-3.5 w-3.5" />
                Original Baseline Assignment
              </div>
              <div className="mt-2 space-y-1 text-xs text-ink-secondary">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span>{snap.teacherName}</span>
                  <ArrowRight className="h-3 w-3 text-amber-500" />
                  <span className="font-semibold text-ink">{teacher?.name || session.teacherId}</span>
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  <span>{snap.roomName}</span>
                  <ArrowRight className="h-3 w-3 text-amber-500" />
                  <span className="font-semibold text-ink">{room?.roomName || session.roomId}</span>
                </div>
                <div className="flex flex-wrap items-center gap-1.5 tabular-nums">
                  <span>
                    {snap.day} {snap.startTime}–{snap.endTime}
                  </span>
                  <ArrowRight className="h-3 w-3 text-amber-500" />
                  <span className="font-semibold text-ink">
                    {session.day} {session.startTime}–{session.endTime}
                  </span>
                </div>
              </div>
            </div>
          )}

          <div className="mt-5 flex justify-end">
            <button onClick={onClose} className="btn-secondary">
              Close
            </button>
          </div>
        </div>
      </motion.div>
    </motion.div>
  );
}
