import React from 'react';
import { Inbox, ArrowRight } from 'lucide-react';
import { useStore } from '../../store/useStore';
import { useI18n } from '../../lib/i18n';

export function PendingJobsDrawer() {
  const { t } = useI18n();
  const unreviewedCount = useStore((s) =>
    s.gcodeJobs.reduce((acc, j) => acc + ((j.status || 'unreviewed') === 'unreviewed' ? 1 : 0), 0),
  );
  const setView = useStore((s) => s.setView);

  if (unreviewedCount === 0) return null;

  return (
    <div className="p-3 mx-2 sm:mx-0 mb-4 rounded-2xl bg-surface-1 border border-line-strong shadow-sm flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 animate-fadeIn">
      <div className="flex items-center gap-2.5">
        <div className="w-8 h-8 rounded-xl bg-accent/20 border border-accent/40 flex items-center justify-center text-accent-text shrink-0">
          <Inbox size={16} />
        </div>
        <div>
          <span className="font-display font-bold text-xs text-text flex items-center gap-1.5">
            <span>{t('inboxTitle')}</span>
            <span className="px-1.5 py-0.2 rounded-full text-[10px] font-mono font-bold bg-accent text-accent-ink">
              {t(unreviewedCount === 1 ? 'inboxPendingBadgeOne' : 'inboxPendingBadge', {
                count: unreviewedCount,
              })}
            </span>
          </span>
          <p className="text-[11px] text-muted">
            {t('pendingDrawerSubtitle')}
          </p>
        </div>
      </div>

      <button
        type="button"
        onClick={() => setView('inbox')}
        className="px-3 py-1.5 rounded-xl bg-accent text-accent-ink hover:bg-accent-strong text-xs font-bold flex items-center gap-1.5 shadow-xs transition-all active:scale-95 cursor-pointer shrink-0 self-end sm:self-auto"
      >
        <span>{t('pendingDrawerBtn')}</span>
        <ArrowRight size={13} />
      </button>
    </div>
  );
}
