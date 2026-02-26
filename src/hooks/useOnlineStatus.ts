import { useSyncExternalStore } from 'react';

function subscribe(callback: () => void) {
    window.addEventListener('online', callback);
    window.addEventListener('offline', callback);
    return () => {
        window.removeEventListener('online', callback);
        window.removeEventListener('offline', callback);
    };
}

function getSnapshot() {
    return navigator.onLine;
}

/** Hook that tracks browser online/offline status reactively */
export function useOnlineStatus(): boolean {
    return useSyncExternalStore(subscribe, getSnapshot);
}
