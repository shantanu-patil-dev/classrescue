import { AlertTriangle, RefreshCw } from 'lucide-react';
import { AppProvider, useApp } from './context/AppContext';
import { Layout } from './components/Layout';
import { ToastContainer } from './components/Toast';
import { CommandCenter } from './pages/CommandCenter';
import { LiveTimetable } from './pages/LiveTimetable';
import { AIRecovery } from './pages/AIRecovery';
import { WhatIfSimulator } from './pages/WhatIfSimulator';
import { ResourceIntelligence } from './pages/ResourceIntelligence';
import { Notifications } from './pages/Notifications';
import { ActivityHistory } from './pages/ActivityHistory';
import { Settings } from './pages/Settings';

function AppShell() {
  const { activePage, backendError, refreshAll } = useApp();

  const renderPage = () => {
    switch (activePage) {
      case 'command-center':
        return <CommandCenter />;
      case 'live-timetable':
        return <LiveTimetable />;
      case 'ai-recovery':
        return <AIRecovery />;
      case 'what-if':
        return <WhatIfSimulator />;
      case 'resources':
        return <ResourceIntelligence />;
      case 'notifications':
        return <Notifications />;
      case 'history':
        return <ActivityHistory />;
      case 'settings':
        return <Settings />;
      default:
        return <CommandCenter />;
    }
  };

  return (
    <Layout>
      {backendError && (
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-rose-200 dark:border-rose-900/60 bg-rose-50 dark:bg-rose-950/30 px-4 py-3 text-xs text-rose-800 dark:text-rose-200">
          <div className="flex items-center gap-2">
            <AlertTriangle className="h-4 w-4 shrink-0" />
            <span>
              <strong>Backend unreachable:</strong> {backendError}. Ensure FastAPI is running on{' '}
              <code className="font-mono">http://127.0.0.1:8000</code>.
            </span>
          </div>
          <button onClick={() => void refreshAll()} className="btn-secondary py-1.5 px-3 text-xs">
            <RefreshCw className="h-3.5 w-3.5" /> Retry
          </button>
        </div>
      )}
      {renderPage()}
      <ToastContainer />
    </Layout>
  );
}

export default function App() {
  return (
    <AppProvider>
      <AppShell />
    </AppProvider>
  );
}
