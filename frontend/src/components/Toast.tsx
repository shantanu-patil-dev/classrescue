import { AnimatePresence, motion } from 'framer-motion';
import { AlertCircle, CheckCircle2, Info, X, AlertTriangle } from 'lucide-react';
import { useApp } from '../context/AppContext';

export function ToastContainer() {
  const { toasts, dismissToast } = useApp();

  return (
    <div className="fixed bottom-5 right-5 z-50 flex flex-col gap-2.5 max-w-sm w-full pointer-events-none px-4 sm:px-0">
      <AnimatePresence>
        {toasts.map((t) => {
          const palette =
            t.type === 'success'
              ? { icon: CheckCircle2, iconCls: 'bg-emerald-500/15 text-emerald-500', bar: 'bg-emerald-500' }
              : t.type === 'error'
              ? { icon: AlertCircle, iconCls: 'bg-rose-500/15 text-rose-500', bar: 'bg-rose-500' }
              : t.type === 'warning'
              ? { icon: AlertTriangle, iconCls: 'bg-amber-500/15 text-amber-500', bar: 'bg-amber-500' }
              : { icon: Info, iconCls: 'bg-indigo-500/15 text-indigo-500', bar: 'bg-indigo-500' };
          const Icon = palette.icon;

          return (
            <motion.div
              key={t.id}
              initial={{ opacity: 0, y: 18, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 12, scale: 0.96 }}
              transition={{ duration: 0.2 }}
              className="pointer-events-auto relative overflow-hidden flex items-start gap-3 rounded-2xl border border-line bg-surface p-3.5 shadow-elevated"
            >
              <span className={`absolute left-0 top-0 bottom-0 w-1 ${palette.bar}`} />
              <div className={`ml-1 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl ${palette.iconCls}`}>
                <Icon className="h-4 w-4" />
              </div>
              <div className="flex-1 min-w-0 pt-0.5">
                <p className="text-sm font-semibold text-ink">{t.title}</p>
                {t.description && (
                  <p className="mt-0.5 text-xs text-ink-muted leading-relaxed">{t.description}</p>
                )}
              </div>
              <button
                onClick={() => dismissToast(t.id)}
                className="rounded-lg p-1 text-ink-muted hover:bg-surface-hover hover:text-ink transition-colors"
                aria-label="Dismiss notification"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </motion.div>
          );
        })}
      </AnimatePresence>
    </div>
  );
}
