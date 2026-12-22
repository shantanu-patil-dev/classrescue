import { useState } from 'react';
import { FlaskConical, Play, RotateCcw, Plus, Trash2, ShieldCheck, AlertTriangle, Sparkles } from 'lucide-react';
import { api } from '../api';
import { useApp } from '../context/AppContext';
import { StatusBadge } from '../components/StatusBadge';
import { TimetableGrid } from '../components/TimetableGrid';
import type { SimulationResponse } from '../types';

const PRESET_SCENARIOS = [
  {
    title: 'Three teachers unavailable tomorrow',
    prompts: ['What happens if three teachers become unavailable tomorrow?'],
    grad: 'from-indigo-500 to-violet-500',
  },
  {
    title: 'Lab 1 & Lab 2 both down today',
    prompts: ['Lab 1 is unavailable today.', 'Lab 2 is unavailable today.'],
    grad: 'from-cyan-500 to-indigo-500',
  },
  {
    title: 'SY-A lectures cancelled after 12 PM',
    prompts: ['Cancel all lectures of SY-A after 12 PM.'],
    grad: 'from-amber-500 to-rose-500',
  },
  {
    title: 'Cascading: Patil leave + Lab 2 down',
    prompts: ['Patil sir is on leave after 11 AM.', 'Lab 2 computers are unavailable today.'],
    grad: 'from-violet-500 to-fuchsia-500',
  },
];

export function WhatIfSimulator() {
  const { timetable, pushToast } = useApp();
  const [prompts, setPrompts] = useState<string[]>([
    'What happens if three teachers become unavailable tomorrow?',
  ]);
  const [running, setRunning] = useState(false);
  const [result, setResult] = useState<SimulationResponse | null>(null);
  const [compareMode, setCompareMode] = useState<'after' | 'before'>('after');

  const updatePrompt = (idx: number, val: string) => {
    setPrompts((prev) => prev.map((p, i) => (i === idx ? val : p)));
  };

  const addPrompt = () => setPrompts((prev) => [...prev, '']);
  const removePrompt = (idx: number) => setPrompts((prev) => prev.filter((_, i) => i !== idx));

  const runSim = async (overridePrompts?: string[]) => {
    const list = (overridePrompts || prompts).map((p) => p.trim()).filter(Boolean);
    if (list.length === 0) return;
    setRunning(true);
    try {
      const res = await api.runSimulation({
        prompts: list,
        activeDay: timetable?.settings.activeDay,
        activeDate: timetable?.settings.activeDate,
      });
      setResult(res);
      pushToast({
        type: 'info',
        title: 'Simulation Complete',
        description: 'Evaluated in isolated sandbox. Live timetable was NOT modified.',
      });
    } catch (err) {
      pushToast({ type: 'error', title: 'Simulation failed', description: String(err) });
    } finally {
      setRunning(false);
    }
  };

  const resetSim = () => {
    setResult(null);
    setPrompts(['']);
  };

  const simDay =
    result?.steps.find((s) => s.parsed?.day)?.parsed.day || timetable?.settings.activeDay || 'Tue';

  const affectedIds = new Set<string>();
  result?.steps.forEach((st) => st.plan?.affectedSessions.forEach((s) => affectedIds.add(s.id)));

  return (
    <div className="space-y-5">
      {/* Banner Header */}
      <div className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
        <div>
          <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-brand-cyan">
            <FlaskConical className="h-3.5 w-3.5" />
            Isolated Sandbox Workspace
          </div>
          <h1 className="mt-1 text-2xl sm:text-3xl font-bold tracking-tight text-ink">What-If Simulator</h1>
          <p className="mt-1 text-sm text-ink-secondary">
            Stress-test single or compounding disruptions without ever modifying your live timetable.
          </p>
        </div>
        <button onClick={resetSim} className="btn-secondary">
          <RotateCcw className="h-4 w-4" />
          Reset Sandbox
        </button>
      </div>

      {/* Presets */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {PRESET_SCENARIOS.map((preset) => (
          <button
            key={preset.title}
            onClick={() => {
              setPrompts(preset.prompts);
              void runSim(preset.prompts);
            }}
            className="card card-hover relative overflow-hidden p-4 text-left"
          >
            <div className={`h-1 w-full absolute top-0 left-0 right-0 bg-gradient-to-r ${preset.grad}`} />
            <div className="flex items-center gap-1.5 text-[11px] font-bold text-brand-indigo pt-1">
              <Sparkles className="h-3.5 w-3.5" />
              Preset Scenario
            </div>
            <div className="mt-1.5 text-sm font-bold text-ink">{preset.title}</div>
            <div className="mt-1 text-[11px] text-ink-muted line-clamp-1">{preset.prompts.join(' + ')}</div>
          </button>
        ))}
      </div>

      {/* Scenario Builder */}
      <div className="card p-5 space-y-3.5">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-bold text-ink">Hypothetical Disruption Queue</h2>
          <button onClick={addPrompt} className="btn-secondary py-1.5 px-3 text-xs">
            <Plus className="h-3.5 w-3.5" />
            Add Step
          </button>
        </div>
        <div className="space-y-2.5">
          {prompts.map((p, i) => (
            <div key={i} className="flex items-center gap-2.5">
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-brand-indigo/10 text-xs font-bold text-brand-indigo tabular-nums">
                {i + 1}
              </span>
              <input
                type="text"
                value={p}
                onChange={(e) => updatePrompt(i, e.target.value)}
                placeholder='e.g. "Lab 2 computers are unavailable today."'
                className="input-field flex-1 text-xs"
              />
              {prompts.length > 1 && (
                <button
                  onClick={() => removePrompt(i)}
                  className="rounded-xl p-2 text-ink-muted hover:bg-rose-50 hover:text-rose-600 transition-colors"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              )}
            </div>
          ))}
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line pt-3.5">
          <span className="text-xs text-ink-muted flex items-center gap-1.5">
            <ShieldCheck className="h-4 w-4 text-emerald-500" />
            Runs in an isolated snapshot — live schedule remains 100% untouched.
          </span>
          <button onClick={() => void runSim()} disabled={running} className="btn-primary px-6">
            <Play className="h-4 w-4" />
            {running ? 'Simulating…' : 'Execute Simulation'}
          </button>
        </div>
      </div>

      {/* Results */}
      {result && timetable && (
        <div className="space-y-5">
          <div className="card border-cyan-300/70 dark:border-cyan-800/60 bg-gradient-to-br from-[#ECFEFF] via-surface to-[#EEF2FF] dark:from-cyan-950/30 dark:via-surface dark:to-indigo-950/30 p-5">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
              <div className="flex flex-wrap items-center gap-2">
                <StatusBadge tone="cyan" dot>SIMULATED — NOT APPLIED TO LIVE</StatusBadge>
                <span className="text-sm font-bold text-ink">{result.summary.overallStatus}</span>
              </div>
              {result.summary.unsolvableSessions > 0 && (
                <StatusBadge tone="danger">
                  <AlertTriangle className="h-3 w-3" /> {result.summary.unsolvableSessions} Shortage(s)
                </StatusBadge>
              )}
            </div>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {[
                { label: 'Scenarios Tested', value: result.summary.scenariosEvaluated, cls: 'text-indigo-600 dark:text-indigo-400' },
                { label: 'Affected Sessions', value: result.summary.totalAffectedSessions, cls: 'text-violet-600 dark:text-violet-400' },
                { label: 'Affected Students', value: result.summary.totalAffectedStudents, cls: 'text-cyan-600 dark:text-cyan-400' },
                { label: 'Unsolvable', value: result.summary.unsolvableSessions, cls: result.summary.unsolvableSessions > 0 ? 'text-rose-600' : 'text-emerald-600' },
              ].map((m) => (
                <div key={m.label} className="rounded-xl border border-line bg-surface p-3.5">
                  <div className="text-[10px] font-bold uppercase tracking-wide text-ink-muted">{m.label}</div>
                  <div className={`mt-1 text-2xl font-bold tabular-nums ${m.cls}`}>{m.value}</div>
                </div>
              ))}
            </div>
          </div>

          <div className="space-y-3">
            {result.steps.map((step, i) => (
              <div key={i} className="card p-4 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="text-sm font-bold text-ink">
                    Step {i + 1}: &ldquo;{step.prompt}&rdquo;
                  </div>
                  {step.plan ? (
                    <StatusBadge tone={step.plan.validationStatus === 'unsolvable' ? 'danger' : 'success'}>
                      {step.plan.validationStatus === 'unsolvable'
                        ? 'Resource Shortage'
                        : `${step.plan.strategies.length} Recovery Option(s)`}
                    </StatusBadge>
                  ) : (
                    <StatusBadge tone="warning">Needs Clarification</StatusBadge>
                  )}
                </div>
                {step.plan && (
                  <div className="text-xs text-ink-secondary">
                    <span className="font-semibold text-ink">{step.parsed.summary}</span> ·{' '}
                    {step.plan.impact.affectedSessionsCount} session(s), {step.plan.impact.affectedStudents} students impacted.
                    {step.plan.strategies[0] && (
                      <div className="mt-2.5 rounded-xl border border-emerald-200/80 dark:border-emerald-900/60 bg-emerald-50/60 dark:bg-emerald-950/25 p-3 text-xs">
                        <span className="font-bold text-emerald-700 dark:text-emerald-300">
                          Best Simulated Option ({step.plan.strategies[0].score.totalScore}/100):
                        </span>{' '}
                        {step.plan.strategies[0].recommendationReason}
                      </div>
                    )}
                    {step.plan.unsolvableReasons.map((ur) => (
                      <div key={ur.sessionId} className="mt-2.5 rounded-xl border border-rose-200 dark:border-rose-900/60 bg-rose-50/70 dark:bg-rose-950/25 p-3 text-xs text-rose-800 dark:text-rose-200">
                        {ur.reason}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>

          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-bold text-ink">Simulated Before vs After ({simDay})</h3>
              <div className="inline-flex rounded-xl border border-line bg-surface-muted p-1">
                <button
                  onClick={() => setCompareMode('before')}
                  className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold ${compareMode === 'before' ? 'bg-surface text-ink shadow-subtle' : 'text-ink-muted'}`}
                >
                  Live (Unchanged)
                </button>
                <button
                  onClick={() => setCompareMode('after')}
                  className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold ${compareMode === 'after' ? 'bg-gradient-to-r from-[#06B6D4] to-[#6366F1] text-white shadow-sm' : 'text-ink-muted'}`}
                >
                  Simulated After
                </button>
              </div>
            </div>
            <TimetableGrid
              sessions={compareMode === 'before' ? result.beforeSessions : result.afterSessions}
              teachers={timetable.teachers}
              rooms={timetable.rooms}
              classes={timetable.classes}
              day={simDay}
              affectedIds={compareMode === 'before' ? affectedIds : undefined}
              proposedIds={compareMode === 'after' ? affectedIds : undefined}
              compact
            />
          </div>
        </div>
      )}
    </div>
  );
}
