import { useEffect, useState } from 'react';
import { Bell, Copy, Download, Share2, Info, Sparkles, CheckCheck } from 'lucide-react';
import { api } from '../api';
import { useApp } from '../context/AppContext';
import { StatusBadge } from '../components/StatusBadge';
import { EmptyState } from '../components/EmptyState';
import type { NotificationItem } from '../types';

export function Notifications() {
  const { pushToast, setActivePage, dashboard } = useApp();
  const [items, setItems] = useState<NotificationItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [readIds, setReadIds] = useState<Set<string>>(() => {
    try {
      const saved = localStorage.getItem('classrescue-read-notices');
      return saved ? new Set(JSON.parse(saved)) : new Set();
    } catch {
      return new Set();
    }
  });

  const load = async () => {
    try {
      const list = await api.getNotifications();
      setItems(list);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, [dashboard?.metrics.generatedNotices]);

  const markRead = (id: string) => {
    setReadIds((prev) => {
      const next = new Set(prev);
      next.add(id);
      localStorage.setItem('classrescue-read-notices', JSON.stringify(Array.from(next)));
      return next;
    });
  };

  const markAllRead = () => {
    const next = new Set(items.map((i) => i.id));
    setReadIds(next);
    localStorage.setItem('classrescue-read-notices', JSON.stringify(Array.from(next)));
    pushToast({ type: 'success', title: 'All notices marked as read' });
  };

  const handleCopy = (n: NotificationItem) => {
    void navigator.clipboard.writeText(n.message);
    markRead(n.id);
    pushToast({ type: 'success', title: 'Notice copied to clipboard' });
  };

  const handleDownload = async (n: NotificationItem) => {
    const blob = new Blob([n.message], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${n.classId}_${n.subject.replace(/\s+/g, '_')}_${n.id}.txt`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    markRead(n.id);
    try {
      await api.markNotificationExported(n.id);
      await load();
    } catch {
      // non-fatal
    }
    pushToast({ type: 'success', title: 'Notification downloaded' });
  };

  const handleShare = async (n: NotificationItem) => {
    markRead(n.id);
    if (navigator.share) {
      try {
        await navigator.share({ title: n.title, text: n.message });
      } catch {
        // cancelled
      }
    } else {
      handleCopy(n);
    }
  };

  const downloadAll = () => {
    const combined = items.map((n) => `${n.title}\n${'='.repeat(40)}\n${n.message}`).join('\n\n\n');
    const blob = new Blob([combined], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `ClassRescue_All_Notices_${new Date().toISOString().slice(0, 10)}.txt`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    pushToast({ type: 'success', title: `Exported ${items.length} notice(s)` });
  };

  const unreadCount = items.filter((n) => !readIds.has(n.id)).length;

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
        <div>
          <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-brand-indigo">
            <Bell className="h-3.5 w-3.5" />
            Communication Hub
          </div>
          <h1 className="mt-1 text-2xl sm:text-3xl font-bold tracking-tight text-ink">Notifications</h1>
          <p className="mt-1 text-sm text-ink-secondary">
            Student &amp; faculty academic updates drafted automatically from approved recoveries.
          </p>
        </div>
        {items.length > 0 && (
          <div className="flex flex-wrap items-center gap-2">
            {unreadCount > 0 && (
              <button onClick={markAllRead} className="btn-secondary py-2 text-xs">
                <CheckCheck className="h-4 w-4 text-brand-indigo" />
                Mark all read ({unreadCount})
              </button>
            )}
            <button onClick={downloadAll} className="btn-primary py-2 text-xs">
              <Download className="h-4 w-4" />
              Export All (.txt)
            </button>
          </div>
        )}
      </div>

      {/* Honest delivery status banner */}
      <div className="flex items-start gap-3 rounded-2xl border border-indigo-200/70 dark:border-indigo-900/50 bg-[#F5F3FF] dark:bg-indigo-950/25 px-4 py-3 text-xs text-ink-secondary">
        <Info className="h-4 w-4 text-brand-indigo shrink-0 mt-0.5" />
        <span>
          <strong className="text-ink">Delivery Honesty:</strong> Notices below are generated and ready to copy, download, or share.
          External email/SMS gateways are not connected in this build, so items are never falsely marked as &ldquo;Sent&rdquo;.
        </span>
      </div>

      {loading ? (
        <div className="h-48 animate-pulse rounded-2xl bg-surface-muted" />
      ) : items.length === 0 ? (
        <EmptyState
          icon={Bell}
          title="No notifications generated yet"
          description="Approve a recovery strategy inside the AI Recovery Assistant and formatted notices for every impacted class will appear here automatically."
          action={
            <button onClick={() => setActivePage('ai-recovery')} className="btn-primary">
              <Sparkles className="h-4 w-4" />
              Open AI Recovery Assistant
            </button>
          }
        />
      ) : (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {items.map((n) => {
            const isUnread = !readIds.has(n.id);
            return (
              <div
                key={n.id}
                onClick={() => markRead(n.id)}
                className={`card card-hover relative overflow-hidden p-5 flex flex-col justify-between gap-4 ${
                  isUnread ? 'border-brand-indigo/40' : ''
                }`}
              >
                <span
                  className={`absolute left-0 top-0 bottom-0 w-1 ${
                    isUnread ? 'bg-gradient-to-b from-[#6366F1] to-[#06B6D4]' : 'bg-line'
                  }`}
                />
                <div className="pl-1">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <StatusBadge tone="indigo">{n.classId}</StatusBadge>
                        <StatusBadge tone="violet">Schedule Update</StatusBadge>
                        <StatusBadge tone={n.status === 'exported' ? 'success' : 'neutral'} dot>
                          {n.status === 'exported' ? 'Exported' : 'Generated'}
                        </StatusBadge>
                        {isUnread && (
                          <span className="h-2 w-2 rounded-full bg-brand-indigo animate-pulse" title="Unread" />
                        )}
                      </div>
                      <h3 className="mt-2.5 text-sm font-bold text-ink">{n.title}</h3>
                      <p className="text-[11px] text-ink-muted tabular-nums">
                        {n.date} · {n.timeLabel} · {n.createdAt}
                      </p>
                    </div>
                  </div>

                  <pre className="mt-3 whitespace-pre-wrap rounded-xl border border-line bg-surface-muted/70 p-3.5 font-sans text-xs text-ink leading-relaxed">
                    {n.message}
                  </pre>
                </div>

                <div className="flex items-center justify-end gap-2 border-t border-line pt-3 pl-1">
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      handleCopy(n);
                    }}
                    className="btn-secondary py-1.5 px-3 text-xs"
                  >
                    <Copy className="h-3.5 w-3.5" />
                    Copy
                  </button>
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      void handleShare(n);
                    }}
                    className="btn-secondary py-1.5 px-3 text-xs"
                  >
                    <Share2 className="h-3.5 w-3.5" />
                    Share
                  </button>
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      void handleDownload(n);
                    }}
                    className="btn-primary py-1.5 px-3 text-xs"
                  >
                    <Download className="h-3.5 w-3.5" />
                    Download
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
