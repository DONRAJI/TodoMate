import { api, getAccessToken } from '@/lib/apiClient';
import {
    getQueue,
    dequeue,
    incrementRetry,
    getLastSyncTime,
    setLastSyncTime,
    type SyncEntity,
} from './syncQueue';
import {
    taskRepository,
    eventRepository,
    memoRepository,
    reminderRepository,
} from './repository';

const MAX_RETRIES = 5;

// ── Push: send queued offline changes to server ──
export async function pushChanges(): Promise<{ pushed: number; failed: number }> {
    if (!getAccessToken()) return { pushed: 0, failed: 0 };

    const queue = await getQueue();
    if (queue.length === 0) return { pushed: 0, failed: 0 };

    // Convert queue items to sync API format
    const changes = queue.map((item) => ({
        entity: item.entity,
        action: item.action,
        data: item.action === 'delete'
            ? { id: item.entityId }
            : { id: item.entityId, ...item.data },
        clientUpdatedAt: item.queuedAt,
    }));

    try {
        const result = await api<{ results: Array<{ status: string; entity: string; id: string; resolved?: unknown }> }>(
            '/api/v1/sync/push',
            { method: 'POST', body: JSON.stringify({ changes }) },
        );

        let pushed = 0;
        let failed = 0;

        // Process results and remove successful items from queue
        for (let i = 0; i < result.results.length; i++) {
            const r = result.results[i];
            const queueItem = queue[i];

            if (r.status === 'ok' || r.status === 'created') {
                await dequeue(queueItem.id!);
                pushed++;
            } else if (r.status === 'conflict') {
                // Server wins — apply server version to local IDB
                if (r.resolved) {
                    await applyServerChange(queueItem.entity, r.resolved as Record<string, unknown>);
                }
                await dequeue(queueItem.id!);
                pushed++;
            } else {
                if (queueItem.retries >= MAX_RETRIES) {
                    await dequeue(queueItem.id!); // give up after max retries
                } else {
                    await incrementRetry(queueItem.id!);
                }
                failed++;
            }
        }

        return { pushed, failed };
    } catch (err) {
        console.warn('[Sync] Push failed (offline?):', err);
        return { pushed: 0, failed: queue.length };
    }
}

// ── Pull: fetch server changes since last sync ──
export async function pullChanges(): Promise<{ pulled: number }> {
    if (!getAccessToken()) return { pulled: 0 };

    const since = await getLastSyncTime();
    const params = since ? `?since=${encodeURIComponent(since)}` : '';

    try {
        const data = await api<{
            tasks: unknown[];
            events: unknown[];
            memos: unknown[];
            reminders: unknown[];
            serverTime: string;
        }>(`/api/v1/sync/pull${params}`);

        let pulled = 0;

        // Apply each entity type
        for (const task of data.tasks) {
            await applyServerChange('task', task as Record<string, unknown>);
            pulled++;
        }
        for (const event of data.events) {
            await applyServerChange('event', event as Record<string, unknown>);
            pulled++;
        }
        for (const memo of data.memos) {
            await applyServerChange('memo', memo as Record<string, unknown>);
            pulled++;
        }
        for (const reminder of data.reminders) {
            await applyServerChange('reminder', reminder as Record<string, unknown>);
            pulled++;
        }

        // Update last sync time
        await setLastSyncTime(data.serverTime);

        return { pulled };
    } catch (err) {
        console.warn('[Sync] Pull failed:', err);
        return { pulled: 0 };
    }
}

// ── Full sync: push then pull ──
export async function fullSync(): Promise<{ pushed: number; pulled: number; failed: number }> {
    const pushResult = await pushChanges();
    const pullResult = await pullChanges();
    return {
        pushed: pushResult.pushed,
        pulled: pullResult.pulled,
        failed: pushResult.failed,
    };
}

// ── Apply a server change to local IDB ──
async function applyServerChange(entity: SyncEntity, serverData: Record<string, unknown>): Promise<void> {
    // Map server fields to local format
    const localData: Record<string, unknown> = {
        ...serverData,
        id: (serverData.clientId as string) ?? (serverData.id as string),
        type: entity,
    };

    // Remove server-only fields
    delete localData.clientId;
    delete localData.userId;

    const id = localData.id as string;
    const repo = getRepository(entity);
    const existing = await repo.getById(id);

    if (serverData.deletedAt) {
        // Server says deleted
        if (existing) {
            await repo.delete(id);
        }
    } else if (existing) {
        // Update existing
        await repo.update(localData as any);
    } else {
        // Create new
        await repo.create(localData as any);
    }
}

function getRepository(entity: SyncEntity) {
    switch (entity) {
        case 'task': return taskRepository;
        case 'event': return eventRepository;
        case 'memo': return memoRepository;
        case 'reminder': return reminderRepository;
    }
}
