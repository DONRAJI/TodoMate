import { useEffect, useRef } from 'react';
import { useOnlineStatus } from './useOnlineStatus';
import { useSyncStore } from '@/stores/syncStore';
import { useAuthStore } from '@/stores/authStore';

const SYNC_INTERVAL_MS = 5 * 60 * 1000; // 5 minutes

/**
 * Hook that manages automatic sync:
 * - Syncs on mount + when coming back online
 * - Periodic polling every 5 minutes
 * - Pushes immediately after mutations (call triggerPush)
 */
export function useSyncEffect() {
    const isOnline = useOnlineStatus();
    const { sync, push, refreshPending } = useSyncStore();
    const user = useAuthStore((s) => s.user);
    const prevOnline = useRef(isOnline);

    // Initial sync + periodic polling
    useEffect(() => {
        if (!user || !isOnline) return;

        // Initial sync
        sync();

        // Periodic sync
        const interval = setInterval(() => {
            sync();
        }, SYNC_INTERVAL_MS);

        return () => clearInterval(interval);
    }, [user, isOnline, sync]);

    // Coming back online → push pending changes
    useEffect(() => {
        if (!prevOnline.current && isOnline && user) {
            sync();
        }
        prevOnline.current = isOnline;
    }, [isOnline, user, sync]);

    // Refresh pending count on mount
    useEffect(() => {
        refreshPending();
    }, [refreshPending]);

    return { triggerPush: push };
}
