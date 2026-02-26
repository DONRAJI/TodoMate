import type { Suggestion } from '@/utils/assistEngine';

const typeColors: Record<string, string> = {
    reschedule: 'border-l-amber-400',
    start_now: 'border-l-rose-400',
    remind: 'border-l-blue-400',
    focus: 'border-l-teal-400',
    inbox_nudge: 'border-l-indigo-400',
    convert: 'border-l-violet-400',
};

export function AssistCard({ suggestion }: { suggestion: Suggestion }) {
    const borderColor = typeColors[suggestion.type] ?? 'border-l-surface-500';

    return (
        <div
            className={`glass rounded-2xl p-4 border-l-4 ${borderColor} animate-slide-up transition-all`}
        >
            <div className="flex items-start gap-3">
                {/* Icon */}
                <span className="text-2xl shrink-0 mt-0.5">{suggestion.icon}</span>

                {/* Content */}
                <div className="flex-1 min-w-0">
                    <p className="text-sm text-surface-200 leading-relaxed">
                        {suggestion.message}
                    </p>

                    {/* Actions */}
                    <div className="flex gap-2 mt-3">
                        <button
                            onClick={suggestion.onAccept}
                            className="rounded-xl bg-primary-500/20 text-primary-300 px-4 py-1.5 text-xs font-medium transition-all hover:bg-primary-500/30 active:scale-95"
                        >
                            {suggestion.actionLabel}
                        </button>
                        <button
                            onClick={suggestion.onDismiss}
                            className="rounded-xl bg-surface-800/50 text-surface-400 px-3 py-1.5 text-xs transition-all hover:bg-surface-700/50 hover:text-surface-300 active:scale-95"
                        >
                            무시
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
}
