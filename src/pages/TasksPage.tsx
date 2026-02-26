import { useEffect, useState, useMemo } from 'react';
import { useTaskStore } from '@/stores';
import { useTranslation } from '@/hooks';
import type { Task, Priority, TaskStatus, RepeatRule } from '@/types';
import type { TranslationKey } from '@/hooks';

const PRIORITY_COLORS: Record<Priority, string> = {
    high: 'bg-danger/20 text-danger',
    medium: 'bg-warning/20 text-warning',
    low: 'bg-surface-600/40 text-surface-400',
};

const PRIORITY_LABEL_KEYS: Record<Priority, TranslationKey> = {
    high: 'tasks.priority.high',
    medium: 'tasks.priority.medium',
    low: 'tasks.priority.low',
};

const STATUS_TAB_KEYS: { value: TaskStatus | 'all'; labelKey: TranslationKey }[] = [
    { value: 'all', labelKey: 'tasks.tab.all' },
    { value: 'todo', labelKey: 'tasks.tab.todo' },
    { value: 'in_progress', labelKey: 'tasks.tab.inProgress' },
    { value: 'done', labelKey: 'tasks.tab.done' },
];

export function TasksPage() {
    const { tasks, loadTasks, addTask, toggleTask, deleteTask } = useTaskStore();
    const [activeTab, setActiveTab] = useState<TaskStatus | 'all'>('all');
    const [showForm, setShowForm] = useState(false);
    const [newTitle, setNewTitle] = useState('');
    const [newPriority, setNewPriority] = useState<Priority>('medium');
    const [newDueDate, setNewDueDate] = useState('');
    const [newRepeat, setNewRepeat] = useState<RepeatRule>('none');
    const { t } = useTranslation();

    useEffect(() => { loadTasks(); }, [loadTasks]);

    const filtered = useMemo(() => {
        let list = [...tasks];
        if (activeTab !== 'all') {
            list = list.filter((t) => t.status === activeTab);
        }
        return list.sort((a, b) => {
            if (a.status === 'done' && b.status !== 'done') return 1;
            if (a.status !== 'done' && b.status === 'done') return -1;
            const pOrd = { high: 0, medium: 1, low: 2 };
            return pOrd[a.priority] - pOrd[b.priority];
        });
    }, [tasks, activeTab]);

    const handleAddTask = async () => {
        if (!newTitle.trim()) return;
        await addTask({
            title: newTitle.trim(),
            priority: newPriority,
            dueDate: newDueDate || undefined,
            repeat: newRepeat,
        });
        setNewTitle('');
        setNewPriority('medium');
        setNewDueDate('');
        setNewRepeat('none');
        setShowForm(false);
    };

    return (
        <div className="mx-auto max-w-lg px-4 pt-8" id="tasks-page">
            {/* Header */}
            <div className="mb-6 flex items-center justify-between">
                <div>
                    <h1 className="text-2xl font-bold text-surface-100">{t('tasks.title')}</h1>
                    <p className="mt-1 text-sm text-surface-400">
                        {tasks.filter((t) => t.status !== 'done').length}{t('tasks.remaining')}
                    </p>
                </div>
                <button
                    onClick={() => setShowForm(!showForm)}
                    className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary-600 text-white text-xl transition-all hover:bg-primary-500 active:scale-90"
                    id="add-task-btn"
                >
                    {showForm ? '×' : '+'}
                </button>
            </div>

            {/* Add Form */}
            {showForm && (
                <div className="glass rounded-2xl p-4 mb-6 animate-scale-in space-y-3">
                    <input
                        type="text"
                        value={newTitle}
                        onChange={(e) => setNewTitle(e.target.value)}
                        onKeyDown={(e) => e.key === 'Enter' && handleAddTask()}
                        placeholder={t('tasks.titlePlaceholder')}
                        className="w-full rounded-xl bg-surface-800/60 px-4 py-3 text-surface-100 placeholder-surface-500 outline-none focus:ring-2 focus:ring-primary-500/40"
                        autoFocus
                        id="task-title-input"
                    />
                    <div className="flex gap-2">
                        <input
                            type="date"
                            value={newDueDate}
                            onChange={(e) => setNewDueDate(e.target.value)}
                            className="flex-1 rounded-xl bg-surface-800/60 px-3 py-2 text-sm text-surface-300 outline-none"
                            id="task-date-input"
                        />
                        <select
                            value={newPriority}
                            onChange={(e) => setNewPriority(e.target.value as Priority)}
                            className="rounded-xl bg-surface-800/60 px-3 py-2 text-sm text-surface-300 outline-none"
                            id="task-priority-select"
                        >
                            <option value="low">{t('tasks.priority.low')}</option>
                            <option value="medium">{t('tasks.priority.medium')}</option>
                            <option value="high">{t('tasks.priority.high')}</option>
                        </select>
                        <select
                            value={newRepeat}
                            onChange={(e) => setNewRepeat(e.target.value as RepeatRule)}
                            className="rounded-xl bg-surface-800/60 px-3 py-2 text-sm text-surface-300 outline-none"
                            id="task-repeat-select"
                        >
                            <option value="none">{t('repeat.none')}</option>
                            <option value="daily">{t('repeat.daily')}</option>
                            <option value="weekly">{t('repeat.weekly')}</option>
                        </select>
                    </div>
                    <button
                        onClick={handleAddTask}
                        className="w-full rounded-xl bg-primary-600 py-2.5 text-sm font-medium text-white transition-all hover:bg-primary-500"
                        id="task-submit"
                    >
                        {t('tasks.addBtn')}
                    </button>
                </div>
            )}

            {/* Filter tabs */}
            <div className="mb-4 flex gap-2 overflow-x-auto no-scrollbar">
                {STATUS_TAB_KEYS.map((tab) => (
                    <button
                        key={tab.value}
                        onClick={() => setActiveTab(tab.value)}
                        className={`shrink-0 rounded-full px-4 py-1.5 text-sm font-medium transition-all ${activeTab === tab.value
                            ? 'bg-primary-600 text-white'
                            : 'bg-surface-800/60 text-surface-400 hover:text-surface-200'
                            }`}
                    >
                        {t(tab.labelKey)}
                    </button>
                ))}
            </div>

            {/* Task list */}
            <div className="space-y-2 stagger">
                {filtered.length === 0 ? (
                    <div className="glass rounded-2xl p-8 text-center text-surface-500">
                        <p className="text-3xl mb-2">📋</p>
                        <p>{t('tasks.empty')}</p>
                    </div>
                ) : (
                    filtered.map((task) => (
                        <TaskItem key={task.id} task={task} onToggle={toggleTask} onDelete={deleteTask} />
                    ))
                )}
            </div>
        </div>
    );
}

function TaskItem({
    task,
    onToggle,
    onDelete,
}: {
    task: Task;
    onToggle: (id: string) => void;
    onDelete: (id: string) => void;
}) {
    const [swiped, setSwiped] = useState(false);
    const { t } = useTranslation();

    return (
        <div className="relative group">
            <div
                className={`glass rounded-xl px-4 py-3.5 flex items-center gap-3 transition-all ${swiped ? 'translate-x-[-60px]' : ''
                    }`}
                onClick={() => setSwiped(!swiped)}
            >
                <button
                    onClick={(e) => { e.stopPropagation(); onToggle(task.id); }}
                    className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-lg border-2 transition-all ${task.status === 'done'
                        ? 'border-primary-500 bg-primary-500/20'
                        : 'border-surface-600 hover:border-primary-400'
                        }`}
                >
                    {task.status === 'done' && <span className="text-primary-300 text-sm">✓</span>}
                </button>

                <div className="flex-1 min-w-0">
                    <p className={`text-[15px] font-medium ${task.status === 'done' ? 'text-surface-500 line-through' : 'text-surface-100'}`}>
                        {task.repeat !== 'none' && <span className="mr-1 text-xs">🔁</span>}
                        {task.title}
                    </p>
                    <div className="flex items-center gap-2 mt-1">
                        {task.dueDate && (
                            <span className="text-xs text-surface-400 flex items-center gap-1">
                                📅 {task.dueDate}
                            </span>
                        )}
                        {task.dueTime && (
                            <span className="text-xs text-info">⏰ {task.dueTime}</span>
                        )}
                    </div>
                </div>

                <span className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold ${PRIORITY_COLORS[task.priority]}`}>
                    {t(PRIORITY_LABEL_KEYS[task.priority])}
                </span>
            </div>

            {/* Delete button */}
            {swiped && (
                <button
                    onClick={() => onDelete(task.id)}
                    className="absolute right-0 top-0 bottom-0 flex w-14 items-center justify-center rounded-r-xl bg-danger text-white text-sm font-medium animate-fade-in"
                >
                    {t('common.delete')}
                </button>
            )}
        </div>
    );
}
