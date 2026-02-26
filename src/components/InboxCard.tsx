import { useInboxStore } from '@/stores';
import { useTranslation } from '@/hooks';
import type { EntityType, InboxItem } from '@/types';

const typeConfig: Record<EntityType, { icon: string; color: string; key: string }> = {
    task: { icon: '✅', color: 'text-emerald-400', key: 'quick.type.task' },
    event: { icon: '📅', color: 'text-blue-400', key: 'quick.type.event' },
    memo: { icon: '📝', color: 'text-amber-400', key: 'quick.type.memo' },
    reminder: { icon: '🔔', color: 'text-purple-400', key: 'quick.type.reminder' },
};

export function InboxCard({ item }: { item: InboxItem }) {
    const { resolveItem, dismissItem } = useInboxStore();
    const { t } = useTranslation();
    const suggested = item.parsed.type;
    const conf = typeConfig[suggested];

    return (
        <div className="glass rounded-2xl p-4 animate-slide-up">
            {/* Raw text */}
            <div className="flex items-start justify-between gap-2 mb-3">
                <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-surface-100 break-words">
                        {item.rawText}
                    </p>
                    {item.parsed.date && (
                        <p className="text-xs text-surface-400 mt-1">
                            📅 {item.parsed.date}
                            {item.parsed.time && <span className="ml-1">⏰ {item.parsed.time}</span>}
                        </p>
                    )}
                </div>
                <button
                    onClick={() => dismissItem(item.id)}
                    className="text-surface-500 hover:text-surface-300 transition-colors text-sm shrink-0 p-1"
                    aria-label={t('common.delete')}
                >
                    ✕
                </button>
            </div>

            {/* AI suggestion */}
            {item.parsed.confidence > 0.4 && (
                <p className="text-xs text-surface-400 mb-3">
                    💡 {conf.icon} <span className={conf.color}>{t(conf.key as never)}</span>
                    {t('inbox.suggestion' as never)}
                </p>
            )}

            {/* Action buttons */}
            <div className="flex gap-2">
                <ActionBtn
                    type="task"
                    suggested={suggested}
                    onClick={() => resolveItem(item.id, 'task')}
                    t={t}
                />
                <ActionBtn
                    type="event"
                    suggested={suggested}
                    onClick={() => resolveItem(item.id, 'event')}
                    t={t}
                />
                <ActionBtn
                    type="memo"
                    suggested={suggested}
                    onClick={() => resolveItem(item.id, 'memo')}
                    t={t}
                />
            </div>
        </div>
    );
}

function ActionBtn({
    type,
    suggested,
    onClick,
    t,
}: {
    type: EntityType;
    suggested: EntityType;
    onClick: () => void;
    t: (key: never) => string;
}) {
    const cfg = typeConfig[type];
    const isSuggested = type === suggested;

    return (
        <button
            onClick={onClick}
            className={`flex-1 py-2 px-3 rounded-xl text-xs font-medium transition-all
                ${isSuggested
                    ? 'bg-primary-500/20 text-primary-300 border border-primary-500/30 ring-1 ring-primary-500/20'
                    : 'bg-surface-800/50 text-surface-400 hover:bg-surface-700/50 hover:text-surface-200 border border-surface-700/30'
                }`}
        >
            {cfg.icon} {t(cfg.key as never)}
        </button>
    );
}
