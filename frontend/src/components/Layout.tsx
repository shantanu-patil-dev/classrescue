import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  LayoutDashboard,
  CalendarRange,
  Sparkles,
  FlaskConical,
  Users,
  Bell,
  History,
  Settings,
  PanelLeftClose,
  PanelLeftOpen,
  Sun,
  Moon,
  Menu,
  X,
  ShieldCheck,
  AlertTriangle,
  Search,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import type { PageId } from '../types';

interface NavGroup {
  label: string;
  items: Array<{ id: PageId; label: string; icon: React.ComponentType<{ className?: string }>; badge?: number }>;
}

export function Layout({ children }: { children: React.ReactNode }) {
  const { activePage, setActivePage, theme, toggleTheme, dashboard, aiMode, setQuickPrompt } = useApp();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [globalSearch, setGlobalSearch] = useState('');

  const pendingCount = dashboard?.metrics.pendingApprovals || 0;
  const noticesCount = dashboard?.metrics.generatedNotices || 0;
  const isValid = dashboard?.validation.isValid ?? true;

  const navGroups: NavGroup[] = [
    {
      label: 'Overview',
      items: [
        { id: 'command-center', label: 'Command Center', icon: LayoutDashboard },
        { id: 'live-timetable', label: 'Live Timetable', icon: CalendarRange },
      ],
    },
    {
      label: 'AI Intelligence',
      items: [
        { id: 'ai-recovery', label: 'AI Recovery', icon: Sparkles, badge: pendingCount || undefined },
        { id: 'what-if', label: 'What-If Simulator', icon: FlaskConical },
        { id: 'resources', label: 'Resource Intelligence', icon: Users },
      ],
    },
    {
      label: 'Operations',
      items: [
        { id: 'notifications', label: 'Notifications', icon: Bell, badge: noticesCount || undefined },
        { id: 'history', label: 'Activity History', icon: History },
      ],
    },
    {
      label: 'System',
      items: [{ id: 'settings', label: 'Settings', icon: Settings }],
    },
  ];

  const handleNav = (id: PageId) => {
    setActivePage(id);
    setMobileOpen(false);
  };

  const handleGlobalSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!globalSearch.trim()) return;
    setQuickPrompt(globalSearch.trim());
    setGlobalSearch('');
    setActivePage('ai-recovery');
  };

  const renderSidebarContent = (isMobile = false) => (
    <div className="flex h-full flex-col bg-[#111827] text-slate-200 border-r border-slate-800/80 select-none">
      {/* Brand Header */}
      <div
        className={`flex h-16 items-center border-b border-slate-800/80 px-4 ${
          collapsed && !isMobile ? 'justify-center' : 'justify-between'
        }`}
      >
        <button
          onClick={() => handleNav('command-center')}
          className="flex items-center gap-3 text-left min-w-0 group"
        >
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#6366F1] via-[#8B5CF6] to-[#06B6D4] text-white shadow-lg shadow-indigo-500/30 transition-transform duration-200 group-hover:scale-105">
            <svg
              viewBox="0 0 24 24"
              className="h-5 w-5"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <rect x="3" y="4" width="18" height="16" rx="3" />
              <path d="M8 2v4M16 2v4M3 10h18" />
              <path d="M9 15l2 2 4-4" />
            </svg>
          </div>
          {(!collapsed || isMobile) && (
            <div className="min-w-0">
              <div className="text-[15px] font-bold tracking-tight text-white leading-none flex items-center gap-1.5">
                ClassRescue
                <span className="rounded-md bg-gradient-to-r from-[#6366F1] to-[#06B6D4] px-1.5 py-0.5 text-[9px] font-extrabold uppercase tracking-wider text-white">
                  AI
                </span>
              </div>
              <div className="mt-1 text-[11px] text-slate-400 leading-none truncate">
                Smart Timetable Ops
              </div>
            </div>
          )}
        </button>

        {isMobile ? (
          <button
            onClick={() => setMobileOpen(false)}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        ) : !collapsed ? (
          <button
            onClick={() => setCollapsed(true)}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white transition-colors"
            title="Collapse sidebar"
          >
            <PanelLeftClose className="h-4 w-4" />
          </button>
        ) : null}
      </div>

      {/* Expand button when collapsed */}
      {collapsed && !isMobile && (
        <div className="flex justify-center pt-3">
          <button
            onClick={() => setCollapsed(false)}
            className="rounded-lg p-2 text-slate-400 hover:bg-slate-800 hover:text-white transition-colors"
            title="Expand sidebar"
          >
            <PanelLeftOpen className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Navigation Groups */}
      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-5">
        {navGroups.map((group) => (
          <div key={group.label}>
            {(!collapsed || isMobile) && (
              <div className="mb-2 px-3 text-[10px] font-bold uppercase tracking-[0.14em] text-slate-500">
                {group.label}
              </div>
            )}
            <div className="space-y-1">
              {group.items.map((item) => {
                const Icon = item.icon;
                const active = activePage === item.id;
                return (
                  <button
                    key={item.id}
                    onClick={() => handleNav(item.id)}
                    title={collapsed && !isMobile ? item.label : undefined}
                    className={`relative flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-[13px] font-medium transition-all duration-150 ${
                      collapsed && !isMobile ? 'justify-center px-0' : ''
                    } ${
                      active
                        ? 'text-white'
                        : 'text-slate-400 hover:bg-slate-800/70 hover:text-slate-100'
                    }`}
                  >
                    {active && (
                      <motion.span
                        layoutId={isMobile ? 'mobileActiveNav' : 'desktopActiveNav'}
                        transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                        className="absolute inset-0 rounded-xl bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] shadow-lg shadow-indigo-600/35"
                      />
                    )}
                    <Icon className={`relative z-10 h-4 w-4 shrink-0 ${active ? 'text-white' : ''}`} />
                    {(!collapsed || isMobile) && (
                      <>
                        <span className="relative z-10 truncate">{item.label}</span>
                        {item.badge !== undefined && (
                          <span
                            className={`relative z-10 ml-auto rounded-full px-2 py-0.5 text-[10px] font-bold tabular-nums ${
                              active
                                ? 'bg-white/20 text-white'
                                : 'bg-indigo-500/20 text-indigo-300'
                            }`}
                          >
                            {item.badge}
                          </span>
                        )}
                      </>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </nav>

      {/* Live Engine Status Pill in Sidebar */}
      {(!collapsed || isMobile) && (
        <div className="mx-3 mb-3 rounded-xl border border-slate-800 bg-slate-900/80 p-3">
          <div className="flex items-center justify-between text-[11px]">
            <span className="flex items-center gap-1.5 font-semibold text-slate-200">
              <span className={`h-2 w-2 rounded-full ${isValid ? 'bg-emerald-400 animate-pulse' : 'bg-rose-400'}`} />
              {isValid ? 'Validator Active' : 'Clash Found'}
            </span>
            <span className="font-mono text-[10px] text-cyan-400">{dashboard?.metrics.currentVersion || 'VER-001'}</span>
          </div>
          <div className="mt-1 text-[10px] text-slate-400">
            Parser: {aiMode === 'gemini' ? 'Gemini NLU API' : 'Offline Rule-Based'}
          </div>
        </div>
      )}

      {/* Bottom Theme + Profile */}
      <div className="border-t border-slate-800/80 p-3 space-y-2">
        <button
          onClick={toggleTheme}
          className={`flex w-full items-center gap-3 rounded-xl px-3 py-2 text-xs font-medium text-slate-400 hover:bg-slate-800 hover:text-white transition-colors ${
            collapsed && !isMobile ? 'justify-center px-0' : ''
          }`}
          title={`Switch to ${theme === 'light' ? 'dark' : 'light'} theme`}
        >
          {theme === 'light' ? <Moon className="h-4 w-4 shrink-0 text-indigo-400" /> : <Sun className="h-4 w-4 shrink-0 text-amber-400" />}
          {(!collapsed || isMobile) && <span>{theme === 'light' ? 'Midnight Dark' : 'Clean Light'}</span>}
        </button>

        <div
          className={`flex items-center gap-3 rounded-xl bg-slate-800/60 border border-slate-700/50 p-2 ${
            collapsed && !isMobile ? 'justify-center' : ''
          }`}
        >
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-[#06B6D4] to-[#6366F1] text-xs font-bold text-white shadow">
            AC
          </div>
          {(!collapsed || isMobile) && (
            <div className="min-w-0">
              <div className="truncate text-xs font-semibold text-white">Academic Coordinator</div>
              <div className="truncate text-[10px] text-slate-400">Computer Engineering</div>
            </div>
          )}
        </div>
      </div>
    </div>
  );

  const mobileBottomItems: Array<{ id: PageId; label: string; icon: React.ComponentType<{ className?: string }> }> = [
    { id: 'command-center', label: 'Home', icon: LayoutDashboard },
    { id: 'live-timetable', label: 'Schedule', icon: CalendarRange },
    { id: 'ai-recovery', label: 'AI Rescue', icon: Sparkles },
    { id: 'resources', label: 'Resources', icon: Users },
  ];

  return (
    <div className="flex h-screen overflow-hidden bg-canvas">
      {/* Desktop Sidebar */}
      <aside className={`hidden md:block shrink-0 transition-all duration-200 ${collapsed ? 'w-[76px]' : 'w-[252px]'}`}>
        {renderSidebarContent(false)}
      </aside>

      {/* Mobile Drawer */}
      <AnimatePresence>
        {mobileOpen && (
          <div className="fixed inset-0 z-50 flex md:hidden">
            <motion.div
              initial={{ x: -280 }}
              animate={{ x: 0 }}
              exit={{ x: -280 }}
              transition={{ type: 'spring', stiffness: 360, damping: 32 }}
              className="w-64 max-w-[82vw] h-full shadow-2xl"
            >
              {renderSidebarContent(true)}
            </motion.div>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="flex-1 bg-[#0B1120]/60 backdrop-blur-sm"
              onClick={() => setMobileOpen(false)}
            />
          </div>
        )}
      </AnimatePresence>

      {/* Main Content Area */}
      <div className="flex flex-1 flex-col min-w-0 overflow-hidden">
        {/* Sleek Top Header Bar */}
        <header className="flex h-16 shrink-0 items-center justify-between gap-4 border-b border-line bg-surface/85 backdrop-blur-md px-4 md:px-7">
          <div className="flex items-center gap-3 flex-1 min-w-0">
            <button
              onClick={() => setMobileOpen(true)}
              className="md:hidden rounded-xl p-2 text-ink-secondary hover:bg-surface-hover"
              aria-label="Open menu"
            >
              <Menu className="h-5 w-5" />
            </button>

            {/* Global Quick Search -> Jumps straight to AI Recovery */}
            <form onSubmit={handleGlobalSearchSubmit} className="hidden sm:flex items-center relative w-full max-w-md">
              <Search className="pointer-events-none absolute left-3 h-4 w-4 text-ink-muted" />
              <input
                type="text"
                value={globalSearch}
                onChange={(e) => setGlobalSearch(e.target.value)}
                placeholder='Ask AI Recovery, e.g. "Patil sir on leave after 11 AM"…'
                className="w-full rounded-xl border border-line bg-canvas pl-9 pr-3 py-2 text-xs text-ink placeholder:text-ink-muted focus:border-brand-indigo focus:bg-surface focus:outline-none focus:ring-4 focus:ring-brand-indigo/10 transition-all"
              />
            </form>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <div
              className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[11px] font-semibold ${
                isValid
                  ? 'border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-800/60 dark:bg-emerald-950/50 dark:text-emerald-300'
                  : 'border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-800/60 dark:bg-rose-950/50 dark:text-rose-300'
              }`}
            >
              {isValid ? <ShieldCheck className="h-3.5 w-3.5" /> : <AlertTriangle className="h-3.5 w-3.5" />}
              <span className="hidden sm:inline">{isValid ? '0 Clashes · Validated' : 'Conflict Detected'}</span>
              <span className="sm:hidden">{isValid ? 'Valid' : 'Clash'}</span>
            </div>

            <button
              onClick={() => handleNav('notifications')}
              className="relative rounded-xl border border-line bg-surface p-2 text-ink-secondary hover:border-brand-indigo/40 hover:text-brand-indigo transition-colors"
              aria-label="Notifications"
            >
              <Bell className="h-4 w-4" />
              {noticesCount > 0 && (
                <span className="absolute -right-1 -top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] px-1 text-[9px] font-bold text-white shadow">
                  {noticesCount}
                </span>
              )}
            </button>

            <button
              onClick={() => handleNav('settings')}
              className="hidden sm:flex h-8 w-8 items-center justify-center rounded-full bg-gradient-to-br from-[#6366F1] to-[#06B6D4] text-[11px] font-bold text-white shadow-sm hover:scale-105 transition-transform"
              title="Settings & Profile"
            >
              AC
            </button>
          </div>
        </header>

        {/* Scrollable Page Viewport with smooth animated transitions */}
        <main className="flex-1 overflow-y-auto px-4 py-5 pb-24 md:px-7 md:py-6 md:pb-8">
          <div className="mx-auto max-w-[1400px]">
            <AnimatePresence mode="wait">
              <motion.div
                key={activePage}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.2, ease: 'easeOut' }}
              >
                {children}
              </motion.div>
            </AnimatePresence>
          </div>
        </main>

        {/* Mobile Bottom Navigation */}
        <nav className="md:hidden fixed bottom-0 left-0 right-0 z-40 flex items-center justify-around border-t border-slate-800 bg-[#111827]/95 backdrop-blur-md px-2 py-1.5">
          {mobileBottomItems.map((it) => {
            const Icon = it.icon;
            const active = activePage === it.id;
            return (
              <button
                key={it.id}
                onClick={() => handleNav(it.id)}
                className={`flex flex-col items-center gap-0.5 rounded-xl px-3 py-1.5 text-[10px] font-semibold transition-colors ${
                  active ? 'text-white bg-indigo-500/25' : 'text-slate-400'
                }`}
              >
                <Icon className="h-4 w-4" />
                <span>{it.label}</span>
              </button>
            );
          })}
        </nav>
      </div>
    </div>
  );
}
