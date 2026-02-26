import { create } from 'zustand';
import type { Task, TaskStatus, Priority, RepeatRule } from '@/types';
import { taskRepository, generateId } from '@/data';

interface TaskState {
    tasks: Task[];
    isLoading: boolean;
    filter: { status?: TaskStatus; priority?: Priority };
    overdueTasks: Task[];

    // Actions
    loadTasks: () => Promise<void>;
    loadOverdue: () => Promise<void>;
    addTask: (input: Partial<Task> & { title: string }) => Promise<Task>;
    updateTask: (id: string, updates: Partial<Task>) => Promise<void>;
    toggleTask: (id: string) => Promise<void>;
    deleteTask: (id: string) => Promise<void>;
    setFilter: (filter: TaskState['filter']) => void;
    spawnRepeats: () => Promise<void>;
}

/* ── Repeat helper: compute next due date ──── */
function getNextDate(currentDate: string, rule: RepeatRule): string | undefined {
    if (rule === 'none' || !currentDate) return undefined;
    const d = new Date(currentDate + 'T00:00:00');
    if (rule === 'daily') d.setDate(d.getDate() + 1);
    else if (rule === 'weekly') d.setDate(d.getDate() + 7);
    else return undefined;
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export const useTaskStore = create<TaskState>((set, get) => ({
    tasks: [],
    isLoading: false,
    filter: {},
    overdueTasks: [],

    async loadTasks() {
        set({ isLoading: true });
        const tasks = await taskRepository.getAll();
        set({ tasks, isLoading: false });
    },

    async loadOverdue() {
        const overdue = await taskRepository.getOverdue();
        set({ overdueTasks: overdue });
    },

    async addTask(input) {
        const now = new Date().toISOString();
        const task: Task = {
            id: generateId(),
            type: 'task',
            title: input.title,
            description: input.description ?? '',
            status: input.status ?? 'todo',
            priority: input.priority ?? 'medium',
            dueDate: input.dueDate,
            dueTime: input.dueTime,
            tags: input.tags ?? [],
            repeat: input.repeat ?? 'none',
            repeatSourceId: input.repeatSourceId,
            createdAt: now,
            updatedAt: now,
        };
        await taskRepository.create(task);
        set({ tasks: [...get().tasks, task] });
        return task;
    },

    async updateTask(id, updates) {
        const existing = get().tasks.find((t) => t.id === id);
        if (!existing) return;
        const updated = { ...existing, ...updates, updatedAt: new Date().toISOString() };
        await taskRepository.update(updated);
        set({ tasks: get().tasks.map((t) => (t.id === id ? updated : t)) });
    },

    async toggleTask(id) {
        const existing = get().tasks.find((t) => t.id === id);
        if (!existing) return;
        const newStatus: TaskStatus = existing.status === 'done' ? 'todo' : 'done';
        const updated = {
            ...existing,
            status: newStatus,
            completedAt: newStatus === 'done' ? new Date().toISOString() : undefined,
            updatedAt: new Date().toISOString(),
        };
        await taskRepository.update(updated);
        set({ tasks: get().tasks.map((t) => (t.id === id ? updated : t)) });

        // 반복 Task 완료 시 → 다음 인스턴스 자동 생성
        if (newStatus === 'done' && existing.repeat !== 'none' && existing.dueDate) {
            const nextDate = getNextDate(existing.dueDate, existing.repeat);
            if (nextDate) {
                const sourceId = existing.repeatSourceId ?? existing.id;
                // 이미 같은 날짜에 반복 인스턴스가 있는지 확인
                const alreadyExists = get().tasks.some(
                    (t) => t.repeatSourceId === sourceId && t.dueDate === nextDate && !t.deletedAt
                );
                if (!alreadyExists) {
                    await get().addTask({
                        title: existing.title,
                        description: existing.description,
                        priority: existing.priority,
                        dueDate: nextDate,
                        dueTime: existing.dueTime,
                        tags: existing.tags,
                        repeat: existing.repeat,
                        repeatSourceId: sourceId,
                    });
                }
            }
        }
    },

    async deleteTask(id) {
        await taskRepository.delete(id);
        set({ tasks: get().tasks.filter((t) => t.id !== id) });
    },

    setFilter(filter) {
        set({ filter });
    },

    /** 오늘까지의 반복 Task 인스턴스를 자동 생성 */
    async spawnRepeats() {
        const tasks = get().tasks;
        const today = new Date().toISOString().split('T')[0];
        const newTasks: Task[] = [];

        for (const task of tasks) {
            if (task.repeat === 'none' || task.status !== 'done' || !task.dueDate || task.deletedAt) continue;
            const sourceId = task.repeatSourceId ?? task.id;
            const nextDate = getNextDate(task.dueDate, task.repeat);
            if (!nextDate || nextDate > today) continue;

            // 이미 존재하는지 확인
            const exists = tasks.some(
                (t) => t.repeatSourceId === sourceId && t.dueDate === nextDate && !t.deletedAt
            ) || newTasks.some((t) => t.repeatSourceId === sourceId && t.dueDate === nextDate);
            if (exists) continue;

            const now = new Date().toISOString();
            const newTask: Task = {
                id: generateId(),
                type: 'task',
                title: task.title,
                description: task.description,
                status: 'todo',
                priority: task.priority,
                dueDate: nextDate,
                dueTime: task.dueTime,
                tags: task.tags,
                repeat: task.repeat,
                repeatSourceId: sourceId,
                createdAt: now,
                updatedAt: now,
            };
            newTasks.push(newTask);
        }

        if (newTasks.length > 0) {
            for (const t of newTasks) {
                await taskRepository.create(t);
            }
            set({ tasks: [...get().tasks, ...newTasks] });
        }
    },
}));
