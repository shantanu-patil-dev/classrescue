import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { api } from '../api';
import type { DashboardData, PageId, TimetableData } from '../types';

export interface ToastMessage {
  id: string;
  type: 'success' | 'error' | 'info' | 'warning';
  title: string;
  description?: string;
}

interface AppContextValue {
  activePage: PageId;
  setActivePage: (page: PageId) => void;
  quickPrompt: string;
  setQuickPrompt: (prompt: string) => void;
  theme: 'light' | 'dark';
  toggleTheme: () => void;
  dashboard: DashboardData | null;
  timetable: TimetableData | null;
  aiMode: string;
  loading: boolean;
  backendError: string | null;
  refreshAll: () => Promise<void>;
  toasts: ToastMessage[];
  pushToast: (toast: Omit<ToastMessage, 'id'>) => void;
  dismissToast: (id: string) => void;
}

const AppContext = createContext<AppContextValue | undefined>(undefined);

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [activePage, setActivePage] = useState<PageId>('command-center');
  const [quickPrompt, setQuickPrompt] = useState<string>('');
  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    const saved = localStorage.getItem('classrescue-theme');
    return saved === 'dark' ? 'dark' : 'light';
  });
  const [dashboard, setDashboard] = useState<DashboardData | null>(null);
  const [timetable, setTimetable] = useState<TimetableData | null>(null);
  const [aiMode, setAiMode] = useState<string>('rule_based_offline');
  const [loading, setLoading] = useState<boolean>(true);
  const [backendError, setBackendError] = useState<string | null>(null);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    localStorage.setItem('classrescue-theme', theme);
  }, [theme]);

  const toggleTheme = useCallback(() => {
    setTheme((prev) => (prev === 'light' ? 'dark' : 'light'));
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const pushToast = useCallback(
    (toast: Omit<ToastMessage, 'id'>) => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      setToasts((prev) => [...prev, { ...toast, id }]);
      setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 4500);
    },
    []
  );

  const refreshAll = useCallback(async () => {
    try {
      const [dash, tt, health] = await Promise.all([
        api.getDashboard(),
        api.getTimetable(),
        api.getHealth(),
      ]);
      setDashboard(dash);
      setTimetable(tt);
      setAiMode(health.aiMode);
      setBackendError(null);
    } catch (err) {
      setBackendError(
        err instanceof Error ? err.message : 'Unable to reach ClassRescue AI backend server.'
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshAll();
  }, [refreshAll]);

  return (
    <AppContext.Provider
      value={{
        activePage,
        setActivePage,
        quickPrompt,
        setQuickPrompt,
        theme,
        toggleTheme,
        dashboard,
        timetable,
        aiMode,
        loading,
        backendError,
        refreshAll,
        toasts,
        pushToast,
        dismissToast,
      }}
    >
      {children}
    </AppContext.Provider>
  );
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
