import React from 'react';
import { Bell, CheckCheck, Trash2, X } from 'lucide-react';
import { useOS } from '../context/OSContext';
import { useStrings } from '../i18n';

export const NotificationCenter: React.FC = () => {
  const {
    settings,
    notifications,
    toasts,
    notificationCenterOpen,
    setNotificationCenterOpen,
    markAllNotificationsRead,
    clearNotifications,
    dismissToast,
  } = useOS();
  const s = useStrings(settings.language);

  const levelBar = (level: string) => {
    if (level === 'error') return 'text-rose-600 dark:text-rose-400';
    if (level === 'warning') return 'text-amber-600 dark:text-amber-400';
    if (level === 'success') return 'text-emerald-600 dark:text-emerald-400';
    return 'text-sky-600 dark:text-sky-400';
  };

  return (
    <>
      {/* Floating Transient Toasts */}
      {toasts.length > 0 && (
        <div className="fixed top-12 end-3 z-[85] w-72 max-w-[calc(100vw-24px)] space-y-2 pointer-events-none">
          {toasts.map((t) => (
            <div
              key={t.id}
              className="pointer-events-auto p-3 rounded-xl bg-white/95 dark:bg-slate-900/95 backdrop-blur-xl border border-slate-200 dark:border-slate-700 shadow-lg flex items-start justify-between gap-2 animate-window-pop"
            >
              <div className="min-w-0">
                <div className={`text-xs font-semibold ${levelBar(t.level)}`}>{t.title}</div>
                {t.body && (
                  <p className="text-[11px] text-slate-600 dark:text-slate-400 mt-0.5 break-words">
                    {t.body}
                  </p>
                )}
              </div>
              <button
                type="button"
                onClick={() => dismissToast(t.id)}
                className="p-0.5 text-slate-400 hover:text-slate-800 dark:hover:text-white cursor-pointer shrink-0"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          ))}
        </div>
      )}

      {/* Drawer */}
      {notificationCenterOpen && (
        <div
          className="fixed inset-0 z-[75]"
          onClick={() => setNotificationCenterOpen(false)}
        >
          <aside
            onClick={(e) => e.stopPropagation()}
            className="fixed top-10 end-2 bottom-20 w-80 max-w-[calc(100vw-16px)] rounded-2xl bg-white/95 dark:bg-slate-900/95 backdrop-blur-xl border border-slate-200 dark:border-slate-700 shadow-2xl flex flex-col overflow-hidden text-slate-900 dark:text-slate-100"
          >
            <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <div className="flex items-center gap-2 text-sm font-semibold">
                <Bell className="w-4 h-4 text-slate-500" />
                <span>{s.notifications}</span>
              </div>
              <div className="flex items-center gap-1">
                {notifications.length > 0 && (
                  <>
                    <button
                      type="button"
                      onClick={markAllNotificationsRead}
                      title={s.markAllRead}
                      className="p-1.5 rounded-md text-slate-500 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                    >
                      <CheckCheck className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={clearNotifications}
                      title={s.clearNotifications}
                      className="p-1.5 rounded-md text-slate-500 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/50 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </>
                )}
              </div>
            </div>

            <div className="flex-1 overflow-y-auto os-scroll divide-y divide-slate-100 dark:divide-slate-800/80">
              {notifications.length === 0 ? (
                <div className="p-8 text-center text-xs text-slate-500 dark:text-slate-400">
                  {s.noNotifications}
                </div>
              ) : (
                notifications.map((item) => (
                  <div
                    key={item.id}
                    className={`p-3.5 ${item.read ? 'opacity-70' : 'bg-slate-50/60 dark:bg-slate-800/30'}`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className={`text-xs font-semibold ${levelBar(item.level)}`}>
                        {item.title}
                      </span>
                      <span className="text-[10px] text-slate-400 font-mono-tabular shrink-0">
                        {new Date(item.createdAt).toLocaleTimeString(
                          settings.language === 'ar' ? 'ar-SA-u-nu-latn' : 'en-US',
                          { hour: '2-digit', minute: '2-digit', hour12: false },
                        )}
                      </span>
                    </div>
                    {item.body && (
                      <p className="text-xs text-slate-600 dark:text-slate-400 mt-1 break-words">
                        {item.body}
                      </p>
                    )}
                  </div>
                ))
              )}
            </div>
          </aside>
        </div>
      )}
    </>
  );
};
