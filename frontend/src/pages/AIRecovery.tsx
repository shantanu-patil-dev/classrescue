import React, { useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Clock,
  Copy,
  Mic,
  MicOff,
  Send,
  ShieldCheck,
  Sparkles,
  XCircle,
  Code2,
  Columns,
  Info,
  Check,
  Loader2,
  Bot,
} from 'lucide-react';
import { api } from '../api';
import { useApp } from '../context/AppContext';
import { StatusBadge } from '../components/StatusBadge';
import { TimetableGrid } from '../components/TimetableGrid';
import type { ParsedDisruption, RecoveryPlan } from '../types';

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  timestamp: string;
  parsed?: ParsedDisruption;
  plan?: RecoveryPlan | null;
  needsClarification?: boolean;
}

const DEMO_PROMPTS = [
  { label: 'Demo 1 · Faculty Leave', text: 'Patil sir is on leave after 11 AM.', accent: 'from-indigo-500 to-violet-500' },
  { label: 'Demo 2 · Lab Failure', text: 'Lab 2 computers are unavailable today.', accent: 'from-cyan-500 to-indigo-500' },
  { label: 'Demo 3 · No-Solution', text: 'Sharma sir is on leave today.', accent: 'from-rose-500 to-amber-500' },
  { label: 'Room Maintenance', text: 'Room 301 is under maintenance today.', accent: 'from-violet-500 to-fuchsia-500' },
  { label: 'Cancel After Lunch', text: 'Cancel all lectures of SY-A after lunch.', accent: 'from-amber-500 to-orange-500' },
  { label: 'Marathi Input', text: 'Patil sir आज रजा 11 नंतर', accent: 'from-emerald-500 to-cyan-500' },
];

export function AIRecovery() {
  const { timetable, quickPrompt, setQuickPrompt, refreshAll, pushToast, setActivePage } = useApp();
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [activePlan, setActivePlan] = useState<RecoveryPlan | null>(null);
  const [activeParsed, setActiveParsed] = useState<ParsedDisruption | null>(null);
  const [selectedStrategyId, setSelectedStrategyId] = useState<string | null>(null);
  const [showJson, setShowJson] = useState(false);
  const [diffView, setDiffView] = useState<'after' | 'before'>('after');
  const [approving, setApproving] = useState(false);
  const [listening, setListening] = useState(false);
  const [voiceLang, setVoiceLang] = useState('en-IN');
  const [clarificationTeacher, setClarificationTeacher] = useState('');
  const [clarificationStart, setClarificationStart] = useState('11:00');
  const [clarificationEnd, setClarificationEnd] = useState('17:00');
  const endRef = useRef<HTMLDivElement | null>(null);
  const recognitionRef = useRef<any>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, submitting]);

  useEffect(() => {
    if (quickPrompt) {
      const p = quickPrompt;
      setQuickPrompt('');
      void submitDisruption(p);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [quickPrompt]);

  const nowTime = () => new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

  const submitDisruption = async (rawText: string, clarificationAnswers?: Record<string, string>) => {
    const text = rawText.trim();
    if (!text) return;
    setSubmitting(true);

    if (!clarificationAnswers) {
      setMessages((prev) => [
        ...prev,
        { id: `u-${Date.now()}`, role: 'user', text, timestamp: nowTime() },
      ]);
      setInput('');
    }

    try {
      const res = await api.analyzeDisruption({
        message: text,
        activeDay: timetable?.settings.activeDay,
        activeDate: timetable?.settings.activeDate,
        clarificationAnswers,
      });

      setActiveParsed(res.parsed);

      if (res.needsClarification) {
        setActivePlan(null);
        setMessages((prev) => [
          ...prev,
          {
            id: `a-${Date.now()}`,
            role: 'assistant',
            text: `I need a quick clarification before checking the timetable: ${res.parsed.clarificationQuestions.join(' ')}`,
            timestamp: nowTime(),
            parsed: res.parsed,
            needsClarification: true,
          },
        ]);
      } else if (res.recoveryPlan) {
        const plan = res.recoveryPlan;
        setActivePlan(plan);
        setSelectedStrategyId(plan.strategies[0]?.id || null);
        setDiffView('after');

        let replyText = '';
        if (plan.impact.affectedSessionsCount === 0) {
          replyText = `No scheduled sessions are affected by "${plan.disruption.affectedResource}" during ${plan.disruption.startTime}–${plan.disruption.endTime} on ${plan.disruption.day}. Your timetable requires no changes.`;
        } else if (plan.validationStatus === 'unsolvable') {
          replyText = `Unable to find a valid clash-free recovery for ${plan.unsolvableReasons.length} affected session(s). Zero invalid assignments were made. Review the diagnostics panel on the right.`;
        } else {
          replyText = `Identified ${plan.impact.affectedSessionsCount} affected session(s) across ${plan.impact.affectedClassesCount} class(es) (${plan.impact.affectedStudents} students). Generated ${plan.strategies.length} validated recovery strateg${plan.strategies.length === 1 ? 'y' : 'ies'}. Top match: ${plan.strategies[0].label} (${plan.strategies[0].score.totalScore}/100).`;
        }

        setMessages((prev) => [
          ...prev,
          {
            id: `a-${Date.now()}`,
            role: 'assistant',
            text: replyText,
            timestamp: nowTime(),
            parsed: res.parsed,
            plan,
          },
        ]);
        await refreshAll();
      }
    } catch (err) {
      pushToast({ type: 'error', title: 'Analysis failed', description: err instanceof Error ? err.message : String(err) });
    } finally {
      setSubmitting(false);
    }
  };

  const handleSubmitForm = (e: React.FormEvent) => {
    e.preventDefault();
    void submitDisruption(input);
  };

  const handleApprove = async () => {
    if (!activePlan || !selectedStrategyId) return;
    setApproving(true);
    try {
      const res = await api.approveRecovery({
        recoveryId: activePlan.id,
        strategyId: selectedStrategyId,
      });
      setActivePlan(res.recovery);
      await refreshAll();
      pushToast({
        type: 'success',
        title: `Recovery Approved (${res.version.id})`,
        description: `Timetable updated with 0 conflicts. ${res.notifications.length} student notice(s) generated.`,
      });
    } catch (err) {
      pushToast({
        type: 'error',
        title: 'Approval rejected by validator',
        description: err instanceof Error ? err.message : String(err),
      });
    } finally {
      setApproving(false);
    }
  };

  const handleReject = async () => {
    if (!activePlan) return;
    try {
      const res = await api.rejectRecovery({ recoveryId: activePlan.id });
      setActivePlan(res.recovery);
      await refreshAll();
      pushToast({ type: 'info', title: 'Recovery Plan Rejected', description: 'Live timetable remains unchanged.' });
    } catch (err) {
      pushToast({ type: 'error', title: 'Error', description: String(err) });
    }
  };

  const toggleVoice = () => {
    const SpeechRec = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRec) {
      pushToast({
        type: 'warning',
        title: 'Voice input unavailable',
        description: 'Your browser does not support Web Speech Recognition. Please use Chrome or Edge.',
      });
      return;
    }

    if (listening && recognitionRef.current) {
      recognitionRef.current.stop();
      setListening(false);
      return;
    }

    const rec = new SpeechRec();
    rec.lang = voiceLang;
    rec.interimResults = false;
    rec.maxAlternatives = 1;
    rec.onstart = () => setListening(true);
    rec.onresult = (event: any) => {
      const transcript = event.results[0][0].transcript;
      setInput(transcript);
      pushToast({ type: 'info', title: 'Voice captured', description: 'Review the transcript and click Analyse.' });
    };
    rec.onerror = () => {
      setListening(false);
      pushToast({ type: 'error', title: 'Microphone error', description: 'Could not transcribe audio input.' });
    };
    rec.onend = () => setListening(false);
    recognitionRef.current = rec;
    rec.start();
  };

  const selectedStrategy = activePlan?.strategies.find((s) => s.id === selectedStrategyId) || null;
  const affectedIds = new Set(activePlan?.affectedSessions.map((s) => s.id) || []);
  const proposedIds = new Set(selectedStrategy?.changes.map((c) => c.sessionId) || []);

  const copyJson = () => {
    if (!activeParsed) return;
    void navigator.clipboard.writeText(JSON.stringify(activeParsed, null, 2));
    pushToast({ type: 'success', title: 'Copied structured JSON' });
  };

  return (
    <div className="space-y-5">
      {/* Sleek AI Header */}
      <div className="relative overflow-hidden rounded-2xl border border-indigo-200/70 dark:border-indigo-900/50 bg-gradient-to-r from-[#EEF2FF] via-[#F5F3FF] to-[#ECFEFF] dark:from-[#172033] dark:via-[#1E1B4B]/70 dark:to-[#0F2430] p-5">
        <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
          <div className="flex items-center gap-3.5">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-[#6366F1] via-[#8B5CF6] to-[#06B6D4] text-white shadow-glow">
              <Sparkles className="h-6 w-6" />
            </div>
            <div>
              <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-ink">AI Recovery Assistant</h1>
              <p className="text-xs sm:text-sm text-ink-secondary">
                Natural-language understanding powered by deterministic CSP scheduling &amp; clash validation.
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <StatusBadge tone="indigo" dot>English · Hindi · Marathi</StatusBadge>
            <StatusBadge tone="success">
              <ShieldCheck className="h-3 w-3" /> Verified Engine
            </StatusBadge>
          </div>
        </div>
      </div>

      {/* Split Layout */}
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-12 items-start">
        {/* LEFT: AI Conversation Console */}
        <div className="card xl:col-span-5 flex flex-col h-[calc(100vh-225px)] min-h-[560px] overflow-hidden">
          <div className="flex items-center justify-between border-b border-line bg-surface-muted/50 px-4 py-3">
            <div className="flex items-center gap-2">
              <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-gradient-to-br from-[#6366F1] to-[#8B5CF6] text-white">
                <Bot className="h-4 w-4" />
              </div>
              <span className="text-sm font-bold text-ink">Disruption Console</span>
            </div>
            <select
              value={voiceLang}
              onChange={(e) => setVoiceLang(e.target.value)}
              className="rounded-lg border border-line bg-surface px-2.5 py-1 text-[11px] font-medium text-ink-secondary"
              title="Voice recognition language"
            >
              <option value="en-IN">Voice: English</option>
              <option value="hi-IN">Voice: Hindi</option>
              <option value="mr-IN">Voice: Marathi</option>
            </select>
          </div>

          <div className="flex-1 overflow-y-auto p-4 space-y-4">
            {messages.length === 0 ? (
              <div className="space-y-4">
                <div className="rounded-2xl border border-indigo-200/70 dark:border-indigo-900/50 bg-gradient-to-br from-[#F5F3FF] to-[#ECFEFF]/60 dark:from-indigo-950/30 dark:to-cyan-950/20 p-4">
                  <p className="text-sm font-bold text-ink">Tell me what happened</p>
                  <p className="mt-1 text-xs text-ink-secondary leading-relaxed">
                    Type or speak any scheduling disruption. I&apos;ll parse it into structured JSON, check the live timetable for clashes, and present ranked recovery options.
                  </p>
                </div>
                <div>
                  <div className="mb-2 text-[10px] font-bold uppercase tracking-[0.14em] text-ink-muted">
                    One-Click Demo Scenarios
                  </div>
                  <div className="grid grid-cols-1 gap-2">
                    {DEMO_PROMPTS.map((dp) => (
                      <button
                        key={dp.label}
                        onClick={() => void submitDisruption(dp.text)}
                        className="group relative overflow-hidden flex items-center justify-between rounded-xl border border-line bg-surface px-3.5 py-2.5 pl-4 text-left transition-all hover:-translate-y-0.5 hover:border-brand-indigo/40 hover:shadow-card"
                      >
                        <span className={`absolute left-0 top-0 bottom-0 w-1 bg-gradient-to-b ${dp.accent}`} />
                        <div>
                          <div className="text-[10px] font-bold uppercase tracking-wide text-brand-indigo">
                            {dp.label}
                          </div>
                          <div className="text-xs font-semibold text-ink mt-0.5">{dp.text}</div>
                        </div>
                        <ArrowRight className="h-4 w-4 text-ink-muted group-hover:text-brand-indigo group-hover:translate-x-0.5 transition-all shrink-0" />
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            ) : (
              messages.map((msg) => (
                <motion.div
                  key={msg.id}
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  className={`flex flex-col ${msg.role === 'user' ? 'items-end' : 'items-start'}`}
                >
                  <div
                    className={`max-w-[92%] rounded-2xl px-4 py-3 text-xs leading-relaxed shadow-subtle ${
                      msg.role === 'user'
                        ? 'bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] text-white'
                        : 'border border-line bg-surface-muted/80 text-ink'
                    }`}
                  >
                    <p>{msg.text}</p>
                    {msg.plan && (
                      <button
                        onClick={() => {
                          setActivePlan(msg.plan || null);
                          setActiveParsed(msg.parsed || null);
                          setSelectedStrategyId(msg.plan?.strategies[0]?.id || null);
                        }}
                        className="mt-2.5 inline-flex items-center gap-1 rounded-lg border border-indigo-200 dark:border-indigo-800 bg-surface px-2.5 py-1 text-[11px] font-semibold text-brand-indigo hover:bg-indigo-50 transition-colors"
                      >
                        Inspect Analysis
                        <ArrowRight className="h-3 w-3" />
                      </button>
                    )}
                  </div>
                  <span className="mt-1 px-1 text-[10px] text-ink-muted tabular-nums">{msg.timestamp}</span>
                </motion.div>
              ))
            )}

            {submitting && (
              <div className="flex items-center gap-2.5 rounded-2xl border border-indigo-200/70 bg-indigo-50/70 dark:border-indigo-900 dark:bg-indigo-950/30 px-4 py-3 text-xs font-medium text-brand-indigo">
                <Loader2 className="h-4 w-4 animate-spin" />
                <span>Parsing instruction &amp; running deterministic solver…</span>
              </div>
            )}
            <div ref={endRef} />
          </div>

          {/* Clarification Box */}
          {activeParsed?.needsClarification && timetable && (
            <div className="border-t border-amber-200 dark:border-amber-800/60 bg-amber-50/80 dark:bg-amber-950/25 p-3.5 space-y-2.5">
              <div className="flex items-center gap-1.5 text-xs font-bold text-amber-800 dark:text-amber-300">
                <Info className="h-3.5 w-3.5" />
                Please clarify missing details
              </div>
              <div className="grid grid-cols-3 gap-2">
                <select
                  value={clarificationTeacher}
                  onChange={(e) => setClarificationTeacher(e.target.value)}
                  className="input-field py-1.5 text-xs col-span-3 sm:col-span-1"
                >
                  <option value="">Select Faculty</option>
                  {timetable.teachers.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name}
                    </option>
                  ))}
                </select>
                <input
                  type="time"
                  value={clarificationStart}
                  onChange={(e) => setClarificationStart(e.target.value)}
                  className="input-field py-1.5 text-xs tabular-nums"
                />
                <input
                  type="time"
                  value={clarificationEnd}
                  onChange={(e) => setClarificationEnd(e.target.value)}
                  className="input-field py-1.5 text-xs tabular-nums"
                />
              </div>
              <button
                onClick={() =>
                  void submitDisruption(activeParsed.rawInput, {
                    ...(clarificationTeacher ? { teacherId: clarificationTeacher } : {}),
                    startTime: clarificationStart,
                    endTime: clarificationEnd,
                  })
                }
                className="btn-primary w-full py-2 text-xs"
              >
                Re-analyse with Details
              </button>
            </div>
          )}

          {/* Large Modern Input Area */}
          <form onSubmit={handleSubmitForm} className="border-t border-line p-3.5 bg-surface space-y-2.5">
            <textarea
              rows={2}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  void submitDisruption(input);
                }
              }}
              placeholder='Describe disruption… e.g. "Patil sir is on leave after 11 AM."'
              className="input-field resize-none text-xs leading-relaxed"
              disabled={submitting}
            />
            <div className="flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={toggleVoice}
                className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold transition-all ${
                  listening
                    ? 'border-rose-400 bg-rose-500 text-white animate-pulse'
                    : 'border-line bg-surface-muted text-ink-secondary hover:border-brand-indigo/40 hover:text-brand-indigo'
                }`}
                title="Voice disruption input"
              >
                {listening ? <MicOff className="h-3.5 w-3.5" /> : <Mic className="h-3.5 w-3.5" />}
                {listening ? 'Listening…' : 'Speak'}
              </button>

              <button type="submit" disabled={!input.trim() || submitting} className="btn-primary px-5 py-2 text-xs">
                {submitting ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Send className="h-3.5 w-3.5" />}
                Analyse &amp; Recover
              </button>
            </div>
          </form>
        </div>

        {/* RIGHT: Structured Output, Impact, Strategies & Diff */}
        <div className="xl:col-span-7 space-y-4">
          {!activePlan && !activeParsed && (
            <div className="card p-12 text-center bg-gradient-to-br from-surface via-surface to-[#F5F3FF]/60 dark:to-indigo-950/20">
              <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-[#6366F1]/15 via-[#8B5CF6]/15 to-[#06B6D4]/15 text-brand-indigo">
                <ShieldCheck className="h-7 w-7" />
              </div>
              <h3 className="text-lg font-bold text-ink">Ready for Disruption Recovery</h3>
              <p className="mx-auto mt-2 max-w-md text-xs text-ink-muted leading-relaxed">
                Pick a demo scenario or enter a custom disruption on the left to inspect the structured JSON extraction, real academic impact metrics, ranked valid strategies, and before/after Timetable Digital Twin.
              </p>
            </div>
          )}

          {/* 1. Interpretation Preview */}
          {activeParsed && (
            <div className="card p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs font-bold uppercase tracking-wider text-ink-muted">
                    Interpretation Preview
                  </span>
                  <StatusBadge tone={activeParsed.needsClarification ? 'warning' : 'indigo'}>
                    {activeParsed.parserMode === 'gemini' ? 'Gemini NLU' : 'Rule-Based Parser'} ·{' '}
                    {Math.round(activeParsed.confidence * 100)}%
                  </StatusBadge>
                  {activeParsed.language !== 'en' && (
                    <StatusBadge tone="cyan">Multilingual ({activeParsed.language})</StatusBadge>
                  )}
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    onClick={() => setShowJson((v) => !v)}
                    className="inline-flex items-center gap-1 rounded-lg border border-line bg-surface-muted px-2.5 py-1 text-[11px] font-semibold text-ink-secondary hover:text-brand-indigo"
                  >
                    <Code2 className="h-3 w-3" />
                    {showJson ? 'Hide JSON' : 'JSON'}
                  </button>
                  <button
                    onClick={copyJson}
                    className="inline-flex items-center gap-1 rounded-lg border border-line bg-surface-muted p-1.5 text-ink-secondary hover:text-brand-indigo"
                  >
                    <Copy className="h-3 w-3" />
                  </button>
                </div>
              </div>

              <div className="mt-3.5 grid grid-cols-2 gap-2.5 sm:grid-cols-4 text-xs">
                <div className="rounded-xl border border-indigo-100 dark:border-indigo-900/50 bg-indigo-50/50 dark:bg-indigo-950/25 p-3">
                  <div className="text-[10px] font-semibold text-indigo-600 dark:text-indigo-400">Disruption Type</div>
                  <div className="mt-1 font-bold text-ink capitalize">
                    {activeParsed.disruptionType.replace(/_/g, ' ')}
                  </div>
                </div>
                <div className="rounded-xl border border-violet-100 dark:border-violet-900/50 bg-violet-50/50 dark:bg-violet-950/25 p-3">
                  <div className="text-[10px] font-semibold text-violet-600 dark:text-violet-400">Affected Resource</div>
                  <div className="mt-1 font-bold text-ink truncate">
                    {[...activeParsed.teacherNames, ...activeParsed.roomNames, ...activeParsed.classIds].join(', ') || '—'}
                  </div>
                </div>
                <div className="rounded-xl border border-cyan-100 dark:border-cyan-900/50 bg-cyan-50/50 dark:bg-cyan-950/25 p-3">
                  <div className="text-[10px] font-semibold text-cyan-600 dark:text-cyan-400">Date</div>
                  <div className="mt-1 font-bold text-ink tabular-nums">
                    {activeParsed.day}, {activeParsed.date}
                  </div>
                </div>
                <div className="rounded-xl border border-emerald-100 dark:border-emerald-900/50 bg-emerald-50/50 dark:bg-emerald-950/25 p-3">
                  <div className="text-[10px] font-semibold text-emerald-600 dark:text-emerald-400">Time Window</div>
                  <div className="mt-1 font-bold text-ink tabular-nums">
                    {activeParsed.startTime && activeParsed.endTime
                      ? `${activeParsed.startTime}–${activeParsed.endTime}`
                      : 'Needs input'}
                  </div>
                </div>
              </div>

              {showJson && (
                <pre className="mt-3 max-h-52 overflow-auto rounded-xl border border-slate-800 bg-[#0F172A] p-3.5 text-[11px] font-mono text-cyan-300">
                  {JSON.stringify(activeParsed, null, 2)}
                </pre>
              )}
            </div>
          )}

          {/* 2. Impact Intelligence */}
          {activePlan && (
            <div className="card p-5">
              <div className="flex items-center justify-between mb-3">
                <h2 className="text-xs font-bold uppercase tracking-wider text-ink-muted">
                  Academic Impact Intelligence
                </h2>
                <StatusBadge
                  dot
                  tone={
                    activePlan.impact.recoveryStatus === 'No Solution'
                      ? 'danger'
                      : activePlan.impact.recoveryStatus === 'No Impact'
                      ? 'neutral'
                      : 'success'
                  }
                >
                  {activePlan.impact.recoveryStatus}
                </StatusBadge>
              </div>
              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-5">
                {[
                  { label: 'Sessions', value: activePlan.impact.affectedSessionsCount, cls: 'text-indigo-600 dark:text-indigo-400' },
                  { label: 'Classes', value: activePlan.impact.affectedClassesCount, cls: 'text-violet-600 dark:text-violet-400' },
                  { label: 'Faculty', value: activePlan.impact.affectedTeachersCount, cls: 'text-cyan-600 dark:text-cyan-400' },
                  { label: 'Students', value: activePlan.impact.affectedStudents, cls: 'text-emerald-600 dark:text-emerald-400' },
                  { label: 'Reschedule', value: activePlan.impact.sessionsRequiringRescheduling, cls: 'text-amber-600 dark:text-amber-400' },
                ].map((stat) => (
                  <div key={stat.label} className="rounded-xl border border-line bg-surface-muted/50 p-3 text-center">
                    <div className="text-[10px] font-semibold uppercase tracking-wide text-ink-muted">{stat.label}</div>
                    <div className={`mt-1 text-2xl font-bold tabular-nums ${stat.cls}`}>{stat.value}</div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* 3. No-Solution Diagnostics */}
          {activePlan && activePlan.validationStatus === 'unsolvable' && (
            <div className="card border-rose-300 dark:border-rose-800/70 bg-rose-50/70 dark:bg-rose-950/25 p-5 space-y-3">
              <div className="flex items-start gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-rose-500 text-white">
                  <AlertTriangle className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-rose-900 dark:text-rose-200">
                    No Valid Recovery Solution Exists
                  </h3>
                  <p className="mt-0.5 text-xs text-rose-800/80 dark:text-rose-300/80">
                    ClassRescue AI refuses to invent unavailable faculty or introduce scheduling clashes. Zero changes were applied.
                  </p>
                </div>
              </div>
              <div className="space-y-2.5">
                {activePlan.unsolvableReasons.map((ur) => (
                  <div key={ur.sessionId} className="rounded-xl border border-rose-200 dark:border-rose-900/50 bg-surface p-4 text-xs">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-bold text-ink">
                        {ur.className} · {ur.subject}
                      </span>
                      <StatusBadge tone="danger">{ur.missingResource}</StatusBadge>
                    </div>
                    <div className="mt-1 text-ink-muted tabular-nums">
                      {ur.day}, {ur.date} · {ur.startTime}–{ur.endTime}
                    </div>
                    <p className="mt-2 font-medium text-ink-secondary">{ur.reason}</p>
                    {ur.details.length > 0 && (
                      <ul className="mt-2 list-disc list-inside space-y-0.5 text-[11px] text-ink-muted">
                        {ur.details.map((d, i) => (
                          <li key={i}>{d}</li>
                        ))}
                      </ul>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* 4. Ranked Recovery Strategies */}
          {activePlan && activePlan.strategies.length > 0 && (
            <div className="card p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-base font-bold text-ink">Validated Recovery Strategies</h2>
                  <p className="text-xs text-ink-muted">
                    Every strategy passes all 6 independent hard-constraint checks.
                  </p>
                </div>
                {activePlan.approvalStatus === 'approved' && (
                  <StatusBadge tone="success" dot>Approved &amp; Committed</StatusBadge>
                )}
                {activePlan.approvalStatus === 'rejected' && (
                  <StatusBadge tone="danger" dot>Rejected</StatusBadge>
                )}
              </div>

              <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
                {activePlan.strategies.map((st) => {
                  const isSelected = st.id === selectedStrategyId;
                  return (
                    <button
                      key={st.id}
                      onClick={() => setSelectedStrategyId(st.id)}
                      className={`flex flex-col rounded-2xl border p-4 text-left transition-all ${
                        isSelected
                          ? 'border-brand-indigo bg-gradient-to-br from-indigo-50 to-violet-50 ring-2 ring-brand-indigo/25 dark:from-indigo-950/60 dark:to-violet-950/40'
                          : 'border-line bg-surface hover:border-brand-indigo/40 hover:shadow-card'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] font-bold uppercase tracking-wider text-brand-indigo">
                          {st.label}
                        </span>
                        <span className="rounded-full bg-brand-indigo/10 px-2 py-0.5 text-xs font-bold text-brand-indigo tabular-nums">
                          {st.score.totalScore}/100
                        </span>
                      </div>
                      <div className="mt-1.5 text-xs font-bold text-ink">{st.title}</div>
                      <div className="mt-1 text-[11px] text-ink-muted line-clamp-2">{st.description}</div>
                      <div className="mt-auto pt-3 flex flex-wrap items-center gap-1.5">
                        {st.isRecommended && <StatusBadge tone="violet">Top Pick</StatusBadge>}
                        <StatusBadge tone="success">
                          <Check className="h-2.5 w-2.5" /> Valid
                        </StatusBadge>
                      </div>
                    </button>
                  );
                })}
              </div>

              {selectedStrategy && (
                <div className="rounded-2xl border border-line bg-surface-muted/50 p-4 space-y-4">
                  <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                    <div>
                      <h3 className="text-sm font-bold text-ink">
                        {selectedStrategy.label}: {selectedStrategy.title}
                      </h3>
                      <p className="mt-1 text-xs text-ink-secondary">{selectedStrategy.recommendationReason}</p>
                    </div>
                    <StatusBadge tone="success" dot>
                      {selectedStrategy.validation.checkedSessions} checked · 0 clashes
                    </StatusBadge>
                  </div>

                  {/* Transparent Score Breakdown Bars */}
                  <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-5 text-[11px]">
                    {[
                      { k: 'Minimal Changes', v: selectedStrategy.score.minimalChangesScore, max: 25, bar: 'bg-indigo-500' },
                      { k: 'Teacher Match', v: selectedStrategy.score.teacherSuitabilityScore, max: 25, bar: 'bg-violet-500' },
                      { k: 'Room Fit', v: selectedStrategy.score.classroomCompatibilityScore, max: 20, bar: 'bg-cyan-500' },
                      { k: 'Student Comfort', v: selectedStrategy.score.studentConvenienceScore, max: 20, bar: 'bg-emerald-500' },
                      { k: 'Availability', v: selectedStrategy.score.resourceAvailabilityScore, max: 10, bar: 'bg-amber-500' },
                    ].map((sc) => (
                      <div key={sc.k} className="rounded-xl border border-line bg-surface p-2.5">
                        <div className="text-[10px] text-ink-muted">{sc.k}</div>
                        <div className="mt-0.5 font-bold text-ink tabular-nums">
                          {sc.v}/{sc.max}
                        </div>
                        <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-surface-muted">
                          <div className={`h-full rounded-full ${sc.bar}`} style={{ width: `${(sc.v / sc.max) * 100}%` }} />
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* Exact Session Changes */}
                  <div className="space-y-2">
                    <div className="text-[10px] font-bold uppercase tracking-wider text-ink-muted">
                      Proposed Changes ({selectedStrategy.changes.length})
                    </div>
                    {selectedStrategy.changes.map((ch) => (
                      <div key={ch.sessionId} className="rounded-xl border border-line bg-surface p-3.5 text-xs">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="font-bold text-ink">
                            {ch.before.classId} · {ch.before.subject}
                          </span>
                          <span className="text-[11px] text-ink-muted tabular-nums">
                            {ch.before.day} {ch.before.startTime}–{ch.before.endTime}
                            {(ch.before.startTime !== ch.after.startTime || ch.before.day !== ch.after.day) && (
                              <span className="font-bold text-brand-indigo">
                                {' '}→ {ch.after.day} {ch.after.startTime}–{ch.after.endTime}
                              </span>
                            )}
                          </span>
                        </div>
                        <div className="mt-1.5 flex flex-wrap items-center gap-2 text-[11px] text-ink-secondary">
                          {ch.after.status === 'cancelled' ? (
                            <span className="font-bold text-rose-600">Marked as Cancelled</span>
                          ) : (
                            <>
                              <span>{ch.before.teacherName}</span>
                              <ArrowRight className="h-3 w-3 text-brand-indigo" />
                              <span className="font-bold text-emerald-600 dark:text-emerald-400">{ch.after.teacherName}</span>
                              <span className="text-ink-muted">·</span>
                              <span>{ch.before.roomName}</span>
                              <ArrowRight className="h-3 w-3 text-brand-indigo" />
                              <span className="font-bold text-ink">{ch.after.roomName}</span>
                            </>
                          )}
                        </div>
                        <p className="mt-1.5 text-[11px] text-ink-muted leading-relaxed">{ch.explanation}</p>
                      </div>
                    ))}
                  </div>

                  {/* Approval Controls */}
                  <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4">
                    <span className="text-[11px] font-medium text-emerald-700 dark:text-emerald-400 flex items-center gap-1.5">
                      <CheckCircle2 className="h-4 w-4" />
                      All {selectedStrategy.validation.checksPassed.length} hard constraints verified
                    </span>
                    {activePlan.approvalStatus === 'pending' ? (
                      <div className="flex items-center gap-2">
                        <button onClick={handleReject} className="btn-danger py-2 text-xs">
                          <XCircle className="h-3.5 w-3.5" />
                          Reject
                        </button>
                        <button onClick={handleApprove} disabled={approving} className="btn-emerald py-2 text-xs">
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          {approving ? 'Applying…' : `Approve ${selectedStrategy.label}`}
                        </button>
                      </div>
                    ) : activePlan.approvalStatus === 'approved' ? (
                      <button onClick={() => setActivePage('notifications')} className="btn-primary py-2 text-xs">
                        View Student Notices
                        <ArrowRight className="h-3.5 w-3.5" />
                      </button>
                    ) : null}
                  </div>
                </div>
              )}

              {/* Before vs After Timetable Digital Twin */}
              {timetable && selectedStrategy && (
                <div className="space-y-3 pt-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2 text-xs font-bold text-ink">
                      <Columns className="h-4 w-4 text-brand-indigo" />
                      Before vs After Digital Twin ({activePlan.disruption.day})
                    </div>
                    <div className="inline-flex rounded-xl border border-line bg-surface-muted p-1">
                      <button
                        onClick={() => setDiffView('before')}
                        className={`rounded-lg px-3 py-1 text-[11px] font-semibold transition-all ${
                          diffView === 'before' ? 'bg-rose-500 text-white shadow-sm' : 'text-ink-muted hover:text-ink'
                        }`}
                      >
                        Before Recovery
                      </button>
                      <button
                        onClick={() => setDiffView('after')}
                        className={`rounded-lg px-3 py-1 text-[11px] font-semibold transition-all ${
                          diffView === 'after'
                            ? 'bg-gradient-to-r from-[#10B981] to-[#06B6D4] text-white shadow-sm'
                            : 'text-ink-muted hover:text-ink'
                        }`}
                      >
                        After Recovery
                      </button>
                    </div>
                  </div>
                  <TimetableGrid
                    sessions={diffView === 'before' ? activePlan.beforeSessions : selectedStrategy.proposedSessions}
                    teachers={timetable.teachers}
                    rooms={timetable.rooms}
                    classes={timetable.classes}
                    day={activePlan.disruption.day}
                    affectedIds={diffView === 'before' ? affectedIds : undefined}
                    proposedIds={diffView === 'after' ? proposedIds : undefined}
                    compact
                  />
                </div>
              )}

              {/* Recovery Timeline */}
              {activePlan.timeline.length > 0 && (
                <div className="border-t border-line pt-4">
                  <div className="mb-2.5 flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-ink-muted">
                    <Clock className="h-3.5 w-3.5 text-brand-indigo" />
                    Recovery Audit Timeline
                  </div>
                  <div className="space-y-2">
                    {activePlan.timeline.map((ev, i) => (
                      <div key={i} className="flex items-center gap-3 text-xs">
                        <span className="font-mono text-[11px] font-semibold text-brand-indigo tabular-nums w-12 shrink-0">
                          {ev.time}
                        </span>
                        <span className="h-2 w-2 rounded-full bg-gradient-to-r from-[#6366F1] to-[#06B6D4] shrink-0" />
                        <span className="text-ink-secondary">{ev.event}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
