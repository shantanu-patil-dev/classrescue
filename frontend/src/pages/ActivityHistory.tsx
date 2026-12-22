import { useEffect, useState } from 'react';
import { History, RotateCcw, Undo2, GitBranch, CheckCircle2 } from 'lucide-react';
import { api } from '../api';
import { useApp } from '../context/AppContext';
import { StatusBadge } from '../components/StatusBadge';
import type { AuditEntry, Disruption, VersionSummary } from '../types';

export function ActivityHistory() {
  const { refreshAll, pushToast, dashboard } = useApp();
  const [auditLog, setAuditLog] = useState<AuditEntry[]>([]);
  const [versions, setVersions] = useState<VersionSummary[]>([]);
  const [disruptions, setDisruptions] = useState<Disruption[]>([]);
  const [busy, setBusy] = useState(false);

  const load = async () => {
    const res = await api.getHistory();
    setAuditLog(res.auditLog);
    setVersions(res.versions);
    setDisruptions(res.disruptions);
  };

  useEffect(() => {
    void load();
  }, [dashboard?.metrics.currentVersion, dashboard?.metrics.activeDisruptions]);

  const handleUndo = async () => {
    setBusy(true);
    try {
      const res = await api.undoLast();
      await refreshAll();
      await load();
      pushToast({
        type: 'success',
        title: `Reverted to ${res.restoredVersion.id}`,
        description: res.restoredVersion.label,
      });
    } catch (err) {
      pushToast({ type: 'error', title: 'Cannot undo', description: err instanceof Error ? err.message : String(err) });
    } finally {
      setBusy(false);
    }
  };

  const handleRestore = async (ver: VersionSummary) => {
    setBusy(true);
    try {
      await api.restoreVersion(ver.id);
      await refreshAll();
      await load();
      pushToast({
        type: 'success',
        title: `Restored ${ver.id}`,
        description: ver.label,
      });
    } catch (err) {
      pushToast({ type: 'error', title: 'Restore failed', description: String(err) });
    } finally {
      setBusy(false);
    }
  };

  const catTone = (cat: string) => {
    if (cat === 'approval') return 'success' as const;
    if (cat === 'disruption') return 'warning' as const;
    if (cat === 'rejection') return 'danger' as const;
    if (cat === 'undo' || cat === 'restore') return 'cyan' as const;
    if (cat === 'strategy') return 'violet' as const;
    return 'indigo' as const;
  };

  const dotColor = (cat: string) => {
    if (cat === 'approval') return 'bg-emerald-500';
    if (cat === 'disruption') return 'bg-amber-500';
    if (cat === 'rejection') return 'bg-rose-500';
    if (cat === 'undo' || cat === 'restore') return 'bg-cyan-500';
    if (cat === 'strategy') return 'bg-violet-500';
    return 'bg-indigo-500';
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
        <div>
          <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-brand-violet">
            <History className="h-3.5 w-3.5" />
            Version Control &amp; Audit
          </div>
          <h1 className="mt-1 text-2xl sm:text-3xl font-bold tracking-tight text-ink">Activity History</h1>
          <p className="mt-1 text-sm text-ink-secondary">
            Complete operational timeline, version snapshots, and instant one-click rollback.
          </p>
        </div>
        <button onClick={handleUndo} disabled={busy || versions.length <= 1} className="btn-secondary">
          <Undo2 className="h-4 w-4 text-brand-indigo" />
          Undo Last Change
        </button>
      </div>

      {/* Timetable Version Snapshots */}
      <div className="card overflow-hidden">
        <div className="flex items-center gap-2 border-b border-line bg-surface-muted/60 px-5 py-3.5">
          <GitBranch className="h-4 w-4 text-brand-indigo" />
          <h2 className="text-sm font-bold text-ink">Timetable Version Snapshots ({versions.length})</h2>
        </div>
        <div className="divide-y divide-line">
          {versions
            .slice()
            .reverse()
            .map((v) => (
              <div key={v.id} className="flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-center sm:justify-between hover:bg-surface-hover/40 transition-colors">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded-lg bg-brand-indigo/10 px-2 py-0.5 font-mono text-xs font-bold text-brand-indigo">
                      {v.id}
                    </span>
                    <span className="text-sm font-bold text-ink">{v.label}</span>
                    {v.isCurrent && (
                      <StatusBadge tone="success" dot>
                        <CheckCircle2 className="h-3 w-3" /> Active Live
                      </StatusBadge>
                    )}
                  </div>
                  <p className="mt-1 text-xs text-ink-secondary">{v.summary}</p>
                  <p className="mt-0.5 text-[11px] text-ink-muted tabular-nums">
                    {v.createdAt} · {v.sessionCount} active sessions
                  </p>
                </div>
                {!v.isCurrent && (
                  <button
                    onClick={() => void handleRestore(v)}
                    disabled={busy}
                    className="btn-secondary py-1.5 px-3 text-xs shrink-0 self-start sm:self-center"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    Restore
                  </button>
                )}
              </div>
            ))}
        </div>
      </div>

      {/* Reported Disruptions Table */}
      {disruptions.length > 0 && (
        <div className="card overflow-hidden">
          <div className="border-b border-line bg-surface-muted/60 px-5 py-3.5">
            <h2 className="text-sm font-bold text-ink">Disruption Log ({disruptions.length})</h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-line text-[11px] font-bold uppercase tracking-wider text-ink-muted">
                  <th className="px-5 py-3">ID</th>
                  <th className="px-3 py-3">Instruction</th>
                  <th className="px-3 py-3">Resource</th>
                  <th className="px-3 py-3">Window</th>
                  <th className="px-5 py-3 text-right">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {disruptions.map((d) => (
                  <tr key={d.id} className="hover:bg-surface-hover/40">
                    <td className="px-5 py-3 font-mono text-[11px] text-brand-indigo font-semibold">{d.id}</td>
                    <td className="px-3 py-3 text-ink font-semibold">{d.description}</td>
                    <td className="px-3 py-3 text-ink-secondary">{d.affectedResource}</td>
                    <td className="px-3 py-3 tabular-nums text-ink-muted">
                      {d.day} {d.startTime}–{d.endTime}
                    </td>
                    <td className="px-5 py-3 text-right">
                      <StatusBadge
                        dot
                        tone={
                          d.status === 'approved'
                            ? 'success'
                            : d.status === 'unsolvable' || d.status === 'rejected'
                            ? 'danger'
                            : 'warning'
                        }
                      >
                        {d.status}
                      </StatusBadge>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Chronological Timeline */}
      <div className="card p-5">
        <div className="flex items-center gap-2 mb-5">
          <History className="h-4 w-4 text-brand-indigo" />
          <h2 className="text-sm font-bold text-ink">Chronological Audit Timeline ({auditLog.length})</h2>
        </div>
        <div className="relative space-y-4 pl-6 before:absolute before:left-[9px] before:top-2 before:bottom-2 before:w-0.5 before:bg-line">
          {auditLog.map((entry) => (
            <div key={entry.id} className="relative">
              <span
                className={`absolute -left-6 top-1.5 h-3 w-3 rounded-full ring-4 ring-surface ${dotColor(entry.category)}`}
              />
              <div className="rounded-xl border border-line bg-surface-muted/40 p-3.5 flex flex-col gap-1 sm:flex-row sm:items-start sm:justify-between">
                <div className="space-y-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <StatusBadge tone={catTone(entry.category)}>{entry.category}</StatusBadge>
                    <span className="text-xs font-bold text-ink">{entry.action}</span>
                    {entry.versionId && (
                      <span className="font-mono text-[10px] font-semibold text-brand-indigo">{entry.versionId}</span>
                    )}
                  </div>
                  <p className="text-xs text-ink-secondary leading-relaxed">{entry.summary}</p>
                </div>
                <div className="shrink-0 text-[11px] text-ink-muted tabular-nums sm:text-right">
                  <div className="font-medium">{entry.timestamp}</div>
                  <div className="text-[10px]">{entry.actor}</div>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
