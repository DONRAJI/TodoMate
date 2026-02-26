import { openDB, type DBSchema, type IDBPDatabase } from 'idb';
import type { Task, CalendarEvent, Memo, Reminder, InboxItem, UserPreference, TodoMateItem } from '@/types';
import { enqueue, type SyncEntity } from './syncQueue';

// ── IndexedDB Schema ─────────────────────────
interface TodoMateDB extends DBSchema {
    tasks: { key: string; value: Task; indexes: { 'by-status': string; 'by-dueDate': string } };
    events: { key: string; value: CalendarEvent; indexes: { 'by-startDate': string } };
    memos: { key: string; value: Memo; indexes: { 'by-pinned': number } };
    reminders: { key: string; value: Reminder; indexes: { 'by-datetime': string } };
    inbox: { key: string; value: InboxItem; indexes: { 'by-resolved': number } };
    preferences: { key: string; value: UserPreference };
}

const DB_NAME = 'todomate-db';
const DB_VERSION = 2;

let dbInstance: IDBPDatabase<TodoMateDB> | null = null;

async function getDB(): Promise<IDBPDatabase<TodoMateDB>> {
    if (dbInstance) return dbInstance;

    dbInstance = await openDB<TodoMateDB>(DB_NAME, DB_VERSION, {
        upgrade(db, oldVersion) {
            if (oldVersion < 1) {
                // Tasks store
                const taskStore = db.createObjectStore('tasks', { keyPath: 'id' });
                taskStore.createIndex('by-status', 'status');
                taskStore.createIndex('by-dueDate', 'dueDate');

                // Events store
                const eventStore = db.createObjectStore('events', { keyPath: 'id' });
                eventStore.createIndex('by-startDate', 'startDate');

                // Memos store
                const memoStore = db.createObjectStore('memos', { keyPath: 'id' });
                memoStore.createIndex('by-pinned', 'pinned');

                // Reminders store
                const reminderStore = db.createObjectStore('reminders', { keyPath: 'id' });
                reminderStore.createIndex('by-datetime', 'datetime');

                // Preferences store
                db.createObjectStore('preferences', { keyPath: 'id' });
            }

            if (oldVersion < 2) {
                // Inbox store (v2)
                const inboxStore = db.createObjectStore('inbox', { keyPath: 'id' });
                inboxStore.createIndex('by-resolved', 'resolved');
            }
        },
    });

    return dbInstance;
}

// ── Generic CRUD helpers ─────────────────────
type StoreName = 'tasks' | 'events' | 'memos' | 'reminders' | 'inbox';

function storeNameFor(type: string): StoreName {
    const map: Record<string, StoreName> = {
        task: 'tasks',
        event: 'events',
        memo: 'memos',
        reminder: 'reminders',
        inbox: 'inbox',
    };
    return map[type] ?? 'memos';
}

// ── Sync helper: enqueue change if logged in ──
async function enqueueIfLoggedIn(entity: SyncEntity, entityId: string, action: 'create' | 'update' | 'delete', data?: Record<string, unknown>) {
    try {
        // Only enqueue if user has a token (i.e., logged in)
        const { getAccessToken } = await import('@/lib/apiClient');
        if (getAccessToken()) {
            await enqueue({ entity, entityId, action, data });
        }
    } catch {
        // If apiClient not available, skip sync (guest mode)
    }
}

// ── Repository Interface (for future server sync) ─
export interface IRepository<T> {
    getAll(): Promise<T[]>;
    getById(id: string): Promise<T | undefined>;
    create(item: T): Promise<T>;
    update(item: T): Promise<T>;
    delete(id: string): Promise<void>;
}

export interface IRangeRepository<T> extends IRepository<T> {
    getByDateRange(start: string, end: string): Promise<T[]>;
}

// ── Task Repository ──────────────────────────
export const taskRepository: IRangeRepository<Task> & { getOverdue(): Promise<Task[]> } = {
    async getAll() {
        const db = await getDB();
        const all = await db.getAll('tasks');
        return all.filter((t) => !t.deletedAt);
    },
    async getById(id) {
        const db = await getDB();
        return db.get('tasks', id);
    },
    async getByDateRange(start: string, end: string) {
        const db = await getDB();
        const range = IDBKeyRange.bound(start, end);
        const all = await db.getAllFromIndex('tasks', 'by-dueDate', range);
        return all.filter((t) => !t.deletedAt);
    },
    async getOverdue() {
        const today = new Date().toISOString().split('T')[0];
        const db = await getDB();
        const range = IDBKeyRange.upperBound(today, true); // strictly before today
        const all = await db.getAllFromIndex('tasks', 'by-dueDate', range);
        return all.filter((t) => !t.deletedAt && t.status !== 'done');
    },
    async create(item) {
        const db = await getDB();
        await db.put('tasks', item);
        await enqueueIfLoggedIn('task', item.id, 'create', item as unknown as Record<string, unknown>);
        return item;
    },
    async update(item) {
        const db = await getDB();
        const updated = { ...item, updatedAt: new Date().toISOString() };
        await db.put('tasks', updated);
        await enqueueIfLoggedIn('task', item.id, 'update', updated as unknown as Record<string, unknown>);
        return updated;
    },
    async delete(id) {
        const db = await getDB();
        const item = await db.get('tasks', id);
        if (item) {
            await db.put('tasks', { ...item, deletedAt: new Date().toISOString(), updatedAt: new Date().toISOString() });
            await enqueueIfLoggedIn('task', id, 'delete');
        }
    },
};

// ── Event Repository ─────────────────────────
export const eventRepository: IRangeRepository<CalendarEvent> = {
    async getAll() {
        const db = await getDB();
        const all = await db.getAll('events');
        return all.filter((e) => !e.deletedAt);
    },
    async getById(id) {
        const db = await getDB();
        return db.get('events', id);
    },
    async getByDateRange(start: string, end: string) {
        const db = await getDB();
        const range = IDBKeyRange.bound(start, end);
        const all = await db.getAllFromIndex('events', 'by-startDate', range);
        return all.filter((e) => !e.deletedAt);
    },
    async create(item) {
        const db = await getDB();
        await db.put('events', item);
        await enqueueIfLoggedIn('event', item.id, 'create', item as unknown as Record<string, unknown>);
        return item;
    },
    async update(item) {
        const db = await getDB();
        const updated = { ...item, updatedAt: new Date().toISOString() };
        await db.put('events', updated);
        await enqueueIfLoggedIn('event', item.id, 'update', updated as unknown as Record<string, unknown>);
        return updated;
    },
    async delete(id) {
        const db = await getDB();
        const item = await db.get('events', id);
        if (item) {
            await db.put('events', { ...item, deletedAt: new Date().toISOString(), updatedAt: new Date().toISOString() });
            await enqueueIfLoggedIn('event', id, 'delete');
        }
    },
};

// ── Memo Repository ──────────────────────────
export const memoRepository: IRepository<Memo> = {
    async getAll() {
        const db = await getDB();
        const all = await db.getAll('memos');
        return all.filter((m) => !m.deletedAt);
    },
    async getById(id) {
        const db = await getDB();
        return db.get('memos', id);
    },
    async create(item) {
        const db = await getDB();
        await db.put('memos', item);
        await enqueueIfLoggedIn('memo', item.id, 'create', item as unknown as Record<string, unknown>);
        return item;
    },
    async update(item) {
        const db = await getDB();
        const updated = { ...item, updatedAt: new Date().toISOString() };
        await db.put('memos', updated);
        await enqueueIfLoggedIn('memo', item.id, 'update', updated as unknown as Record<string, unknown>);
        return updated;
    },
    async delete(id) {
        const db = await getDB();
        const item = await db.get('memos', id);
        if (item) {
            await db.put('memos', { ...item, deletedAt: new Date().toISOString(), updatedAt: new Date().toISOString() });
            await enqueueIfLoggedIn('memo', id, 'delete');
        }
    },
};

// ── Reminder Repository ──────────────────────
export const reminderRepository: IRepository<Reminder> = {
    async getAll() {
        const db = await getDB();
        const all = await db.getAll('reminders');
        return all.filter((r) => !r.deletedAt);
    },
    async getById(id) {
        const db = await getDB();
        return db.get('reminders', id);
    },
    async create(item) {
        const db = await getDB();
        await db.put('reminders', item);
        await enqueueIfLoggedIn('reminder', item.id, 'create', item as unknown as Record<string, unknown>);
        return item;
    },
    async update(item) {
        const db = await getDB();
        const updated = { ...item, updatedAt: new Date().toISOString() };
        await db.put('reminders', updated);
        await enqueueIfLoggedIn('reminder', item.id, 'update', updated as unknown as Record<string, unknown>);
        return updated;
    },
    async delete(id) {
        const db = await getDB();
        const item = await db.get('reminders', id);
        if (item) {
            await db.put('reminders', { ...item, deletedAt: new Date().toISOString(), updatedAt: new Date().toISOString() });
            await enqueueIfLoggedIn('reminder', id, 'delete');
        }
    },
};

// ── Preferences Repository ───────────────────
const DEFAULT_PREFS: UserPreference = {
    id: 'user_preference',
    theme: 'dark',
    language: 'ko',
    defaultView: 'home',
    notificationsEnabled: true,
    quickInputDefaultType: 'task',
    weekStartsOn: 1,
};

export const preferencesRepository = {
    async get(): Promise<UserPreference> {
        const db = await getDB();
        const pref = await db.get('preferences', 'user_preference');
        return pref ?? DEFAULT_PREFS;
    },
    async save(prefs: Partial<UserPreference>): Promise<UserPreference> {
        const db = await getDB();
        const current = await this.get();
        const merged = { ...current, ...prefs, id: 'user_preference' as const };
        await db.put('preferences', merged);
        return merged;
    },
};

// ── Inbox Repository ─────────────────────────
export const inboxRepository = {
    async getAll(): Promise<InboxItem[]> {
        const db = await getDB();
        const all = await db.getAll('inbox');
        return all.filter((i) => !i.deletedAt);
    },
    async getUnresolved(): Promise<InboxItem[]> {
        const db = await getDB();
        const all = await db.getAll('inbox');
        return all.filter((i) => !i.deletedAt && !i.resolved);
    },
    async create(item: InboxItem): Promise<InboxItem> {
        const db = await getDB();
        await db.put('inbox', item);
        return item;
    },
    async resolve(id: string, resolvedAs: string, resolvedEntityId: string): Promise<void> {
        const db = await getDB();
        const item = await db.get('inbox', id);
        if (item) {
            await db.put('inbox', {
                ...item,
                resolved: true,
                resolvedAs: resolvedAs as InboxItem['resolvedAs'],
                resolvedEntityId,
                updatedAt: new Date().toISOString(),
            });
        }
    },
    async delete(id: string): Promise<void> {
        const db = await getDB();
        const item = await db.get('inbox', id);
        if (item) {
            await db.put('inbox', { ...item, deletedAt: new Date().toISOString(), updatedAt: new Date().toISOString() });
        }
    },
};

// ── Utility: save any TodoMateItem ───────────
export async function saveItem(item: TodoMateItem): Promise<TodoMateItem> {
    const store = storeNameFor(item.type);
    const db = await getDB();
    await db.put(store, item as never);
    // Also enqueue for sync
    await enqueueIfLoggedIn(
        item.type as SyncEntity,
        item.id,
        'update',
        item as unknown as Record<string, unknown>,
    );
    return item;
}

// ── Utility: generate ID ─────────────────────
export function generateId(): string {
    return `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}
