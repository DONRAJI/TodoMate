import { useEffect, useMemo, useState, useCallback } from 'react';
import { useTaskStore, useEventStore, useMemoStore, useInboxStore } from '@/stores';
import { useTranslation } from '@/hooks';
import { QuickInput, InboxCard, AssistCard, PlanMyDayModal } from '@/components';
import { generateSuggestions, type Suggestion } from '@/utils/assistEngine';
import { scheduleNotification } from '@/utils/notifications';
import { Link } from 'react-router-dom';

export function HomePage() {
    const { tasks, loadTasks, overdueTasks, loadOverdue, spawnRepeats } = useTaskStore();
    const { events, loadEvents } = useEventStore();
    const { memos, loadMemos } = useMemoStore();
    const { items: inboxItems, loadItems: loadInbox } = useInboxStore();
    const { t } = useTranslation();
    const [showPlanModal, setShowPlanModal] = useState(false);

    useEffect(() => {
        loadTasks();
        loadEvents();
        loadMemos();
        loadOverdue();
        spawnRepeats();
        loadInbox();
    }, [loadTasks, loadEvents, loadMemos, loadOverdue, spawnRepeats, loadInbox]);

    const today = new Date().toISOString().split('T')[0];

    const todayTasks = useMemo(
        () => tasks.filter((t) => t.status !== 'done').slice(0, 5),
        [tasks]
    );

    const todayEvents = useMemo(
        () => events.filter((e) => e.startDate === today).slice(0, 3),
        [events, today]
    );

    const upcomingEvents = useMemo(() => {
        const d3 = new Date();
        d3.setDate(d3.getDate() + 3);
        const endDate = `${d3.getFullYear()}-${String(d3.getMonth() + 1).padStart(2, '0')}-${String(d3.getDate()).padStart(2, '0')}`;
        return events
            .filter((e) => e.startDate > today && e.startDate <= endDate)
            .sort((a, b) => a.startDate.localeCompare(b.startDate))
            .slice(0, 5);
    }, [events, today]);

    const recentMemos = useMemo(
        () => [...memos].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)).slice(0, 3),
        [memos]
    );

    const completedToday = useMemo(
        () => tasks.filter((t) => t.completedAt?.startsWith(today)).length,
        [tasks, today]
    );

    const totalPending = tasks.filter((t) => t.status !== 'done').length;

    const greeting = useMemo(() => {
        const hour = new Date().getHours();
        if (hour < 6) return t('home.greeting.dawn');
        if (hour < 12) return t('home.greeting.morning');
        if (hour < 18) return t('home.greeting.afternoon');
        return t('home.greeting.evening');
    }, [t]);

    return (
        <>
            <div className="mx-auto max-w-lg px-4 pt-8 pb-20" id="home-page">
                {/* Header */}
                <header className="mb-6 animate-fade-in">
                    <h1 className="text-2xl font-bold text-surface-100">{greeting}</h1>
                    <p className="mt-1 text-surface-400">
                        {t('home.stats.completed').replace(/^/, `${completedToday}`)} · {totalPending}{t('home.stats.remaining')}
                    </p>
                </header>

                {/* Quick Input */}
                <section className="mb-8 animate-slide-up">
                    <QuickInput />
                </section>

                {/* ── Inbox (수집함) ───────────────── */}
                {inboxItems.length > 0 && (
                    <section className="mb-6 animate-slide-up" style={{ animationDelay: '30ms' }} id="inbox-section">
                        <div className="mb-3 flex items-center gap-2">
                            <h2 className="text-lg font-semibold text-surface-100">{t('inbox.title' as never)}</h2>
                            <span className="rounded-full bg-primary-500/20 text-primary-300 px-2.5 py-0.5 text-xs font-medium">
                                {inboxItems.length}
                            </span>
                        </div>
                        <div className="space-y-2">
                            {inboxItems.slice(0, 5).map((item) => (
                                <InboxCard key={item.id} item={item} />
                            ))}
                            {inboxItems.length > 5 && (
                                <p className="text-xs text-surface-500 text-center">
                                    +{inboxItems.length - 5} {t('inbox.badge' as never)}
                                </p>
                            )}
                        </div>
                    </section>
                )}

                {/* ── 🤖 비서 제안 (Assist) ───────── */}
                <AssistSection
                    tasks={tasks}
                    events={events}
                    inboxItems={inboxItems}
                />

                {/* ── Today Briefing ─────────────── */}
                <section className="mb-6 animate-slide-up" style={{ animationDelay: '50ms' }} id="briefing-card">
                    <h2 className="text-lg font-semibold text-surface-100 mb-3">{t('briefing.title')}</h2>
                    <div className="glass rounded-2xl p-4 space-y-4">
                        {/* Overdue */}
                        {overdueTasks.length > 0 && (
                            <div>
                                <p className="text-xs font-semibold text-danger mb-2">{t('briefing.overdue')}</p>
                                <div className="space-y-1.5">
                                    {overdueTasks.slice(0, 3).map((task) => (
                                        <div key={task.id} className="flex items-center gap-2 text-sm">
                                            <span className="h-2 w-2 rounded-full bg-danger shrink-0" />
                                            <span className="text-surface-200 truncate flex-1">{task.title}</span>
                                            <span className="text-xs text-surface-500 shrink-0">{task.dueDate}</span>
                                        </div>
                                    ))}
                                    {overdueTasks.length > 3 && (
                                        <p className="text-xs text-surface-500">+{overdueTasks.length - 3}...</p>
                                    )}
                                </div>
                            </div>
                        )}

                        {/* Today tasks summary */}
                        <div>
                            <p className="text-xs font-semibold text-primary-400 mb-2">{t('briefing.todayTasks')}</p>
                            {tasks.filter((t) => t.dueDate === today && t.status !== 'done').length > 0 ? (
                                <div className="space-y-1.5">
                                    {tasks.filter((t) => t.dueDate === today && t.status !== 'done').slice(0, 3).map((task) => (
                                        <div key={task.id} className="flex items-center gap-2 text-sm">
                                            <span className={`h-2 w-2 rounded-full shrink-0 ${task.priority === 'high' ? 'bg-danger' : task.priority === 'medium' ? 'bg-warning' : 'bg-surface-500'
                                                }`} />
                                            <span className="text-surface-200 truncate">{task.title}</span>
                                            {task.dueTime && <span className="text-xs text-info shrink-0">{task.dueTime}</span>}
                                        </div>
                                    ))}
                                </div>
                            ) : (
                                <p className="text-xs text-surface-500">✅ {t('home.tasks.empty')}</p>
                            )}
                        </div>

                        {/* Upcoming events (next 3 days) */}
                        {upcomingEvents.length > 0 && (
                            <div>
                                <p className="text-xs font-semibold text-blue-400 mb-2">{t('briefing.upcoming')}</p>
                                <div className="space-y-1.5">
                                    {upcomingEvents.map((event) => (
                                        <div key={event.id} className="flex items-center gap-2 text-sm">
                                            <div className="h-2 w-2 rounded-full shrink-0" style={{ backgroundColor: event.color ?? '#6366f1' }} />
                                            <span className="text-surface-200 truncate flex-1">{event.title}</span>
                                            <span className="text-xs text-surface-500 shrink-0">{event.startDate}</span>
                                        </div>
                                    ))}
                                </div>
                            </div>
                        )}

                        {/* All good message */}
                        {overdueTasks.length === 0 && tasks.filter((t) => t.dueDate === today && t.status !== 'done').length === 0 && upcomingEvents.length === 0 && (
                            <div className="text-center py-2">
                                <p className="text-2xl mb-1">🎉</p>
                                <p className="text-sm text-surface-400">{t('briefing.noOverdue')}</p>
                            </div>
                        )}
                    </div>
                </section>

                {/* Stats cards */}
                <div className="mb-6 grid grid-cols-3 gap-3 stagger">
                    <div className="glass rounded-2xl p-4 text-center">
                        <p className="text-2xl font-bold text-primary-400">{totalPending}</p>
                        <p className="mt-1 text-xs text-surface-400">{t('home.stats.tasks')}</p>
                    </div>
                    <div className="glass rounded-2xl p-4 text-center">
                        <p className="text-2xl font-bold text-blue-400">{todayEvents.length}</p>
                        <p className="mt-1 text-xs text-surface-400">{t('home.stats.todayEvents')}</p>
                    </div>
                    <div className="glass rounded-2xl p-4 text-center">
                        <p className="text-2xl font-bold text-amber-400">{memos.length}</p>
                        <p className="mt-1 text-xs text-surface-400">{t('home.stats.memos')}</p>
                    </div>
                </div>

                {/* Today's tasks */}
                <section className="mb-6 animate-slide-up" style={{ animationDelay: '100ms' }}>
                    <div className="mb-3 flex items-center justify-between">
                        <h2 className="text-lg font-semibold text-surface-100">{t('home.tasks.title')}</h2>
                        <Link to="/tasks" className="text-sm text-primary-400 hover:text-primary-300" id="see-all-tasks">
                            {t('common.seeAll')}
                        </Link>
                    </div>
                    {todayTasks.length === 0 ? (
                        <div className="glass rounded-2xl p-6 text-center text-surface-500">
                            <p className="text-3xl mb-2">🎉</p>
                            <p>{t('home.tasks.empty')}</p>
                        </div>
                    ) : (
                        <div className="space-y-2">
                            {todayTasks.map((task) => (
                                <TaskCard key={task.id} task={task} />
                            ))}
                        </div>
                    )}
                </section>

                {/* Today's events */}
                {todayEvents.length > 0 && (
                    <section className="mb-6 animate-slide-up" style={{ animationDelay: '200ms' }}>
                        <div className="mb-3 flex items-center justify-between">
                            <h2 className="text-lg font-semibold text-surface-100">{t('home.events.title')}</h2>
                            <Link to="/calendar" className="text-sm text-primary-400 hover:text-primary-300">
                                {t('home.events.calendar')}
                            </Link>
                        </div>
                        <div className="space-y-2">
                            {todayEvents.map((event) => (
                                <div key={event.id} className="glass rounded-xl px-4 py-3 flex items-center gap-3">
                                    <div
                                        className="w-1 h-8 rounded-full shrink-0"
                                        style={{ backgroundColor: event.color ?? '#6366f1' }}
                                    />
                                    <div className="flex-1 min-w-0">
                                        <p className="text-sm font-medium text-surface-100 truncate">{event.title}</p>
                                        {event.startTime && (
                                            <p className="text-xs text-surface-400">{event.startTime}</p>
                                        )}
                                    </div>
                                </div>
                            ))}
                        </div>
                    </section>
                )}

                {/* Recent memos */}
                {recentMemos.length > 0 && (
                    <section className="mb-6 animate-slide-up" style={{ animationDelay: '300ms' }}>
                        <div className="mb-3 flex items-center justify-between">
                            <h2 className="text-lg font-semibold text-surface-100">{t('home.memos.title')}</h2>
                            <Link to="/notes" className="text-sm text-primary-400 hover:text-primary-300">
                                {t('common.seeAll')}
                            </Link>
                        </div>
                        <div className="grid grid-cols-2 gap-2">
                            {recentMemos.map((memo) => (
                                <div key={memo.id} className="glass rounded-xl p-3">
                                    <p className="text-sm font-medium text-surface-200 truncate">{memo.title}</p>
                                    <p className="mt-1 text-xs text-surface-500 line-clamp-2">{memo.content}</p>
                                </div>
                            ))}
                        </div>
                    </section>
                )}
            </div>

            {/* ── Plan My Day 플로팅 버튼 ──────── */}
            <button
                onClick={() => setShowPlanModal(true)}
                className="fixed bottom-24 right-5 z-40 rounded-2xl bg-primary-600 text-white px-5 py-3 text-sm font-medium shadow-lg shadow-primary-600/30 transition-all hover:bg-primary-500 hover:shadow-xl active:scale-95 flex items-center gap-2"
                id="plan-my-day-btn"
            >
                📋 오늘 계획 짜줘
            </button>

            {/* Plan My Day Modal */}
            <PlanMyDayModal
                isOpen={showPlanModal}
                onClose={() => setShowPlanModal(false)}
                tasks={tasks}
                events={events}
            />
        </>
    );
}

/* ── Mini Task Card ───────────────────────── */
function TaskCard({ task }: { task: import('@/types').Task }) {
    const toggleTask = useTaskStore((s) => s.toggleTask);
    const { t } = useTranslation();

    const priorityDot: Record<string, string> = {
        high: 'bg-danger',
        medium: 'bg-warning',
        low: 'bg-surface-500',
    };

    return (
        <div className="glass rounded-xl px-4 py-3 flex items-center gap-3 group transition-all hover:bg-surface-800/40">
            <button
                onClick={() => toggleTask(task.id)}
                className="flex h-5 w-5 shrink-0 items-center justify-center rounded-md border-2 border-surface-600 transition-colors hover:border-primary-400 group-hover:border-primary-500"
                aria-label={t('tasks.toggleLabel')}
            >
                {task.status === 'done' && (
                    <span className="text-primary-400 text-xs">✓</span>
                )}
            </button>
            <div className="flex-1 min-w-0">
                <p className={`text-sm font-medium truncate ${task.status === 'done' ? 'text-surface-500 line-through' : 'text-surface-100'}`}>
                    {task.repeat !== 'none' && <span className="mr-1 text-xs">🔁</span>}
                    {task.title}
                </p>
                <div className="flex items-center gap-2 mt-0.5">
                    {task.dueDate && (
                        <span className="text-xs text-surface-400">{task.dueDate}</span>
                    )}
                    {task.dueTime && (
                        <span className="text-xs text-info">{task.dueTime}</span>
                    )}
                </div>
            </div>
            <div className={`h-2 w-2 rounded-full shrink-0 ${priorityDot[task.priority]}`} />
        </div>
    );
}

/* ── Assist Section ──────────────────────── */
function AssistSection({
    tasks,
    events,
    inboxItems,
}: {
    tasks: import('@/types').Task[];
    events: import('@/types').CalendarEvent[];
    inboxItems: import('@/types').InboxItem[];
}) {
    const [dismissed, setDismissed] = useState<Set<string>>(new Set());
    const updateTask = useTaskStore((s) => s.updateTask);

    const handleDismiss = useCallback((id: string) => {
        setDismissed((prev) => new Set(prev).add(id));
    }, []);

    const handleReschedule = useCallback((taskId: string, newDate: string) => {
        const task = tasks.find((t) => t.id === taskId);
        if (task) {
            updateTask(taskId, { dueDate: newDate });
        }
    }, [tasks, updateTask]);

    const handleAddReminder = useCallback((title: string, datetime: string) => {
        const dt = new Date(datetime);
        if (dt > new Date()) {
            scheduleNotification(title, dt, { body: title });
        }
    }, []);

    const handleStartTask = useCallback((taskId: string) => {
        updateTask(taskId, { status: 'in_progress' });
    }, [updateTask]);

    const suggestions: Suggestion[] = useMemo(() => {
        const all = generateSuggestions({
            tasks,
            events,
            inboxItems,
            onRescheduleTask: handleReschedule,
            onAddReminder: handleAddReminder,
            onStartTask: handleStartTask,
            onDismiss: handleDismiss,
        });
        return all.filter((s) => !dismissed.has(s.id));
    }, [tasks, events, inboxItems, dismissed, handleReschedule, handleAddReminder, handleStartTask, handleDismiss]);

    if (suggestions.length === 0) return null;

    return (
        <section className="mb-6 animate-slide-up" style={{ animationDelay: '40ms' }} id="assist-section">
            <h2 className="text-lg font-semibold text-surface-100 mb-3">🤖 비서 제안</h2>
            <div className="space-y-2">
                {suggestions.map((suggestion) => (
                    <AssistCard key={suggestion.id} suggestion={suggestion} />
                ))}
            </div>
        </section>
    );
}
