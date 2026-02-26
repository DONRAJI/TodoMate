import { openDB, type DBSchema, type IDBPDatabase } from 'idb';

// ── Sync Queue Schema ────────────────────────
export type SyncAction = 'create' | 'update' | 'delete';
export type SyncEntity = 'task' | 'event' | 'memo' | 'reminder';

export interface SyncQueueItem {
    /** Auto-incremented key */
    id?: number;
    /** Entity type */
    entity: SyncEntity;
    /** Client-side entity ID */
    entityId: string;
    /** CRUD action */
    action: SyncAction;
    /** Full entity data (for create/update) */
    data?: Record<string, unknown>;
    /** Timestamp when queued */
    queuedAt: string;
    /** Number of failed sync attempts */
    retries: number;
}

interface SyncQueueDB extends DBSchema {
    syncQueue: {
        key: number;
        value: SyncQueueItem;
        indexes: { 'by-entity': string };
    };
    syncMeta: {
        key: string;
        value: { key: string; value: string };
    };
}

const SYNC_DB_NAME = 'todomate-sync';
const SYNC_DB_VERSION = 1;

let syncDbInstance: IDBPDatabase<SyncQueueDB> | null = null;

async function getSyncDB(): Promise<IDBPDatabase<SyncQueueDB>> {
    if (syncDbInstance) return syncDbInstance;

    syncDbInstance = await openDB<SyncQueueDB>(SYNC_DB_NAME, SYNC_DB_VERSION, {
        upgrade(db) {
            const store = db.createObjectStore('syncQueue', {
                keyPath: 'id',
                autoIncrement: true,
            });
            store.createIndex('by-entity', 'entity');

            db.createObjectStore('syncMeta', { keyPath: 'key' });
        },
    });

    return syncDbInstance;
}

// ── Queue Operations ─────────────────────────

/** Add a change to the sync queue */
export async function enqueue(item: Omit<SyncQueueItem, 'id' | 'queuedAt' | 'retries'>): Promise<void> {
    const db = await getSyncDB();

    // Deduplicate: if same entity+entityId already queued, replace
    const tx = db.transaction('syncQueue', 'readwrite');
    const all = await tx.store.getAll();
    for (const existing of all) {
        if (existing.entity === item.entity && existing.entityId === item.entityId) {
            await tx.store.delete(existing.id!);
        }
    }

    await tx.store.add({
        ...item,
        queuedAt: new Date().toISOString(),
        retries: 0,
    });
    await tx.done;
}

/** Get all pending changes */
export async function getQueue(): Promise<SyncQueueItem[]> {
    const db = await getSyncDB();
    return db.getAll('syncQueue');
}

/** Remove a successfully synced item */
export async function dequeue(id: number): Promise<void> {
    const db = await getSyncDB();
    await db.delete('syncQueue', id);
}

/** Clear entire queue */
export async function clearQueue(): Promise<void> {
    const db = await getSyncDB();
    await db.clear('syncQueue');
}

/** Increment retry count */
export async function incrementRetry(id: number): Promise<void> {
    const db = await getSyncDB();
    const item = await db.get('syncQueue', id);
    if (item) {
        item.retries += 1;
        await db.put('syncQueue', item);
    }
}

/** Get queue size */
export async function getQueueSize(): Promise<number> {
    const db = await getSyncDB();
    return db.count('syncQueue');
}

// ── Sync Metadata ────────────────────────────

/** Get last sync timestamp */
export async function getLastSyncTime(): Promise<string | null> {
    const db = await getSyncDB();
    const entry = await db.get('syncMeta', 'lastSyncTime');
    return entry?.value ?? null;
}

/** Set last sync timestamp */
export async function setLastSyncTime(time: string): Promise<void> {
    const db = await getSyncDB();
    await db.put('syncMeta', { key: 'lastSyncTime', value: time });
}
