import { create } from 'zustand';
import { fullSync, pushChanges, pullChanges } from '@/data/syncEngine';
import { getQueueSize } from '@/data/syncQueue';
import { getAccessToken } from '@/lib/apiClient';

export type SyncStatus = 'idle' | 'syncing' | 'success' | 'error' | 'offline';

interface SyncState {
    status: SyncStatus;
    pendingCount: number;
    lastSyncAt: string | null;
    error: string | null;

    /** Full push + pull sync */
    sync: () => Promise<void>;
    /** Push only (for immediate after mutation) */
    push: () => Promise<void>;
    /** Pull only (for periodic refresh) */
    pull: () => Promise<void>;
    /** Refresh pending count */
    refreshPending: () => Promise<void>;
}

export const useSyncStore = create<SyncState>((set) => ({
    status: 'idle',
    pendingCount: 0,
    lastSyncAt: null,
    error: null,

    async sync() {
        if (!getAccessToken()) {
            set({ status: 'offline' });
            return;
        }
        if (!navigator.onLine) {
            set({ status: 'offline' });
            return;
        }

        set({ status: 'syncing', error: null });
        try {
            const result = await fullSync();
            const pending = await getQueueSize();
            set({
                status: result.failed > 0 ? 'error' : 'success',
                pendingCount: pending,
                lastSyncAt: new Date().toISOString(),
                error: result.failed > 0 ? `${result.failed} items failed to sync` : null,
            });
        } catch (err: any) {
            set({ status: 'error', error: err.message ?? 'Sync failed' });
        }
    },

    async push() {
        if (!getAccessToken() || !navigator.onLine) return;
        try {
            await pushChanges();
            const pending = await getQueueSize();
            set({ pendingCount: pending });
        } catch {
            // silent — will retry on next sync
        }
    },

    async pull() {
        if (!getAccessToken() || !navigator.onLine) return;
        try {
            await pullChanges();
            set({ lastSyncAt: new Date().toISOString() });
        } catch {
            // silent
        }
    },

    async refreshPending() {
        const count = await getQueueSize();
        set({ pendingCount: count });
    },
}));
