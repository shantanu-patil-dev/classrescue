import React, { useEffect, useState } from 'react';
import { RotateCcw, Save, Sun, Moon, Cpu, Settings as SettingsIcon } from 'lucide-react';
import { api } from '../api';
import { useApp } from '../context/AppContext';
import { StatusBadge } from '../components/StatusBadge';
import type { InstitutionSettings } from '../types';

export function Settings() {
  const { theme, toggleTheme, refreshAll, pushToast } = useApp();
  const [form, setForm] = useState<InstitutionSettings | null>(null);
  const [aiMode, setAiMode] = useState('rule_based_offline');
  const [geminiModel, setGeminiModel] = useState('gemini-2.0-flash');
  const [saving, setSaving] = useState(false);
  const [resetting, setResetting] = useState(false);

  useEffect(() => {
    void api.getSettings().then((res) => {
      setForm(res.settings);
      setAiMode(res.aiMode);
      setGeminiModel(res.geminiModel);
    });
  }, []);

  if (!form) {
    return <div className="h-64 animate-pulse rounded-2xl bg-surface-muted" />;
  }

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await api.updateSettings(form);
      await refreshAll();
      pushToast({ type: 'success', title: 'Settings saved' });
    } catch (err) {
      pushToast({ type: 'error', title: 'Save failed', description: String(err) });
    } finally {
      setSaving(false);
    }
  };

  const handleReset = async () => {
    const confirmed = window.confirm(
      'Reset the entire timetable, disruption history, versions, and generated notifications back to the baseline demonstration dataset?'
    );
    if (!confirmed) return;
    setResetting(true);
    try {
      await api.resetDemoData();
      await refreshAll();
      pushToast({
        type: 'success',
        title: 'Demo dataset restored',
        description: 'Back to baseline VER-001 with 0 conflicts.',
      });
    } finally {
      setResetting(false);
    }
  };

  return (
    <div className="space-y-5 max-w-3xl">
      <div>
        <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-brand-indigo">
          <SettingsIcon className="h-3.5 w-3.5" />
          System Configuration
        </div>
        <h1 className="mt-1 text-2xl sm:text-3xl font-bold tracking-tight text-ink">Settings</h1>
        <p className="mt-1 text-sm text-ink-secondary">
          Institution configuration, scheduling preferences, AI parser status, and demonstration reset controls.
        </p>
      </div>

      {/* AI Engine Card */}
      <div className="card p-5 bg-gradient-to-r from-[#EEF2FF] via-surface to-[#ECFEFF]/60 dark:from-indigo-950/40 dark:via-surface dark:to-cyan-950/25">
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-start gap-3.5">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-[#6366F1] to-[#06B6D4] text-white shadow-glow">
              <Cpu className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-ink">Language-Understanding Engine</h2>
              <p className="mt-0.5 text-xs text-ink-secondary leading-relaxed">
                {aiMode === 'gemini'
                  ? `Connected to Gemini API (${geminiModel}) via backend environment variable.`
                  : 'Running offline with the deterministic rule-based parser (supports English, Hindi, and Marathi keywords). Set GEMINI_API_KEY in backend/.env to enable Gemini NLU.'}
              </p>
            </div>
          </div>
          <StatusBadge tone={aiMode === 'gemini' ? 'success' : 'indigo'} dot>
            {aiMode === 'gemini' ? 'Gemini Active' : 'Offline Ready'}
          </StatusBadge>
        </div>
      </div>

      {/* Institution & Scheduling Preferences */}
      <form onSubmit={handleSave} className="card p-5 space-y-5">
        <h2 className="text-sm font-bold text-ink">Institution &amp; Academic Timetable Configuration</h2>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-ink-secondary">Institution Name</label>
            <input
              type="text"
              value={form.institutionName}
              onChange={(e) => setForm({ ...form, institutionName: e.target.value })}
              className="input-field text-xs"
            />
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-ink-secondary">Department</label>
            <input
              type="text"
              value={form.departmentName}
              onChange={(e) => setForm({ ...form, departmentName: e.target.value })}
              className="input-field text-xs"
            />
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-ink-secondary">Academic Year</label>
            <input
              type="text"
              value={form.academicYear}
              onChange={(e) => setForm({ ...form, academicYear: e.target.value })}
              className="input-field text-xs"
            />
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-ink-secondary">Active Demo Day</label>
            <select
              value={form.activeDay}
              onChange={(e) => {
                const map: Record<string, string> = {
                  Mon: '2026-12-21',
                  Tue: '2026-12-22',
                  Wed: '2026-12-23',
                  Thu: '2026-12-24',
                  Fri: '2026-12-25',
                };
                setForm({ ...form, activeDay: e.target.value, activeDate: map[e.target.value] || form.activeDate });
              }}
              className="input-field text-xs"
            >
              {['Mon', 'Tue', 'Wed', 'Thu', 'Fri'].map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3.5 sm:grid-cols-4 border-t border-line pt-4">
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-ink-secondary">Day Start</label>
            <input type="time" value={form.dayStart} onChange={(e) => setForm({ ...form, dayStart: e.target.value })} className="input-field text-xs tabular-nums" />
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-ink-secondary">Day End</label>
            <input type="time" value={form.dayEnd} onChange={(e) => setForm({ ...form, dayEnd: e.target.value })} className="input-field text-xs tabular-nums" />
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-ink-secondary">Lunch Start</label>
            <input type="time" value={form.lunchStart} onChange={(e) => setForm({ ...form, lunchStart: e.target.value })} className="input-field text-xs tabular-nums" />
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-ink-secondary">Lunch End</label>
            <input type="time" value={form.lunchEnd} onChange={(e) => setForm({ ...form, lunchEnd: e.target.value })} className="input-field text-xs tabular-nums" />
          </div>
        </div>

        <div className="space-y-2.5 border-t border-line pt-4">
          <div className="text-xs font-bold text-ink">Scheduling Engine Preferences</div>
          {[
            {
              key: 'allowRescheduling' as const,
              label: 'Allow time-slot rescheduling as an alternative strategy',
              desc: 'When disabled, only same-slot substitutions/room swaps are allowed (ideal for testing hard No-Solution detection).',
            },
            {
              key: 'preferSameDay' as const,
              label: 'Prefer same-day recovery slots',
              desc: 'Attempts to relocate displaced sessions on the same day before checking other weekdays.',
            },
            {
              key: 'preferMinimalChanges' as const,
              label: 'Prioritize minimal timetable disruption',
              desc: 'Ranks single-resource substitutions above multi-session reshuffles.',
            },
          ].map((opt) => (
            <label key={opt.key} className="flex items-start gap-3 rounded-xl border border-line bg-surface-muted/50 p-3.5 cursor-pointer hover:border-brand-indigo/30 transition-colors">
              <input
                type="checkbox"
                checked={form[opt.key]}
                onChange={(e) => setForm({ ...form, [opt.key]: e.target.checked })}
                className="mt-0.5 h-4 w-4 rounded accent-[#6366F1]"
              />
              <div>
                <div className="text-xs font-semibold text-ink">{opt.label}</div>
                <div className="text-[11px] text-ink-muted">{opt.desc}</div>
              </div>
            </label>
          ))}
        </div>

        <div className="flex justify-end">
          <button type="submit" disabled={saving} className="btn-primary">
            <Save className="h-4 w-4" />
            {saving ? 'Saving…' : 'Save Preferences'}
          </button>
        </div>
      </form>

      {/* Theme & Demo Reset */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div className="card p-5 flex items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-bold text-ink">Appearance</h3>
            <p className="text-xs text-ink-muted">Theme: {theme === 'light' ? 'Clean Light + Navy' : 'Midnight Dark'}</p>
          </div>
          <button onClick={toggleTheme} className="btn-secondary">
            {theme === 'light' ? <Moon className="h-4 w-4 text-brand-indigo" /> : <Sun className="h-4 w-4 text-amber-400" />}
            Toggle
          </button>
        </div>

        <div className="card p-5 flex items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-bold text-ink">Reset Demo State</h3>
            <p className="text-xs text-ink-muted">Restore baseline VER-001 dataset</p>
          </div>
          <button onClick={handleReset} disabled={resetting} className="btn-danger">
            <RotateCcw className="h-4 w-4" />
            {resetting ? 'Resetting…' : 'Reset'}
          </button>
        </div>
      </div>
    </div>
  );
}
