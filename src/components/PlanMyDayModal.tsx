import { useMemo } from 'react';
import { generateDayPlan, type PlanBlock, type DayPlan } from '@/utils/planEngine';
import { useTaskStore } from '@/stores';
import type { Task, CalendarEvent } from '@/types';

interface Props {
    isOpen: boolean;
    onClose: () => void;
    tasks: Task[];
    events: CalendarEvent[];
}

export function PlanMyDayModal({ isOpen, onClose, tasks, events }: Props) {
    const updateTask = useTaskStore((s) => s.updateTask);

    const today = new Date().toISOString().split('T')[0];

    const plan: DayPlan = useMemo(
        () => generateDayPlan(tasks, events, today),
        [tasks, events, today]
    );

    const handleApply = async () => {
        // 각 task 블록에 dueTime 설정
        for (const period of ['morning', 'afternoon', 'evening'] as const) {
            for (const block of plan[period]) {
                if (block.type === 'task' && block.entityId) {
                    await updateTask(block.entityId, {
                        dueDate: today,
                        dueTime: block.time,
                    });
                }
            }
        }
        onClose();
    };

    if (!isOpen) return null;

    const hasPlan = plan.morning.length > 0 || plan.afternoon.length > 0 || plan.evening.length > 0;

    return (
        <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center">
            {/* Backdrop */}
            <div
                className="absolute inset-0 bg-black/60 backdrop-blur-sm animate-fade-in"
                onClick={onClose}
            />

            {/* Modal */}
            <div className="relative w-full max-w-lg mx-4 mb-4 sm:mb-0 glass rounded-3xl overflow-hidden animate-scale-in border border-surface-700/30">
                {/* Header */}
                <div className="px-6 py-4 border-b border-surface-700/30">
                    <div className="flex items-center justify-between">
                        <h2 className="text-lg font-bold text-surface-100">
                            📋 오늘 계획
                        </h2>
                        <button
                            onClick={onClose}
                            className="text-surface-400 hover:text-surface-200 transition-colors text-xl"
                        >
                            ✕
                        </button>
                    </div>
                    {hasPlan && (
                        <p className="text-xs text-surface-400 mt-1">{plan.summary}</p>
                    )}
                </div>

                {/* Content */}
                <div className="px-6 py-4 max-h-[60vh] overflow-y-auto space-y-5">
                    {!hasPlan ? (
                        <div className="text-center py-8">
                            <p className="text-3xl mb-2">🎉</p>
                            <p className="text-surface-400">오늘은 빈 일정이에요!</p>
                        </div>
                    ) : (
                        <>
                            <PeriodSection label="☀️ 오전" blocks={plan.morning} />
                            <PeriodSection label="🌤️ 오후" blocks={plan.afternoon} />
                            <PeriodSection label="🌙 저녁" blocks={plan.evening} />
                        </>
                    )}
                </div>

                {/* Footer */}
                {hasPlan && (
                    <div className="px-6 py-4 border-t border-surface-700/30 flex gap-3">
                        <button
                            onClick={onClose}
                            className="flex-1 rounded-xl bg-surface-800/50 text-surface-300 py-2.5 text-sm font-medium transition-all hover:bg-surface-700/50"
                        >
                            닫기
                        </button>
                        <button
                            onClick={handleApply}
                            className="flex-1 rounded-xl bg-primary-600 text-white py-2.5 text-sm font-medium transition-all hover:bg-primary-500 active:scale-95"
                        >
                            ✅ 적용하기
                        </button>
                    </div>
                )}
            </div>
        </div>
    );
}

/* ── Period Section ──────────────────────────── */
function PeriodSection({ label, blocks }: { label: string; blocks: PlanBlock[] }) {
    if (blocks.length === 0) return null;

    return (
        <div>
            <p className="text-xs font-semibold text-surface-400 mb-2">{label}</p>
            <div className="space-y-1.5">
                {blocks.map((block) => (
                    <div
                        key={block.id}
                        className="flex items-center gap-3 rounded-xl bg-surface-800/30 px-3 py-2.5 transition-all"
                    >
                        {/* Time */}
                        <span className="text-xs text-surface-400 font-mono w-12 shrink-0">
                            {block.time}
                        </span>

                        {/* Color bar */}
                        <div
                            className="w-1 h-6 rounded-full shrink-0"
                            style={{ backgroundColor: block.color }}
                        />

                        {/* Content */}
                        <div className="flex-1 min-w-0">
                            <p className="text-sm text-surface-200 truncate">{block.title}</p>
                            <p className="text-[10px] text-surface-500">
                                {block.time}~{block.endTime} · {block.type === 'task' ? '할일' : block.type === 'event' ? '일정' : '휴식'}
                            </p>
                        </div>

                        {/* Priority dot */}
                        {block.priority && (
                            <div className={`h-2 w-2 rounded-full shrink-0 ${block.priority === 'high' ? 'bg-danger' :
                                block.priority === 'medium' ? 'bg-warning' : 'bg-surface-500'
                                }`} />
                        )}
                    </div>
                ))}
            </div>
        </div>
    );
}
