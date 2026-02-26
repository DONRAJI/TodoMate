/**
 * Web Notification 요청 및 발송 유틸리티
 * Service Worker가 등록되어 있으면 SW를 통해, 아니면 직접 Notification API 사용
 */
export async function requestNotificationPermission(): Promise<boolean> {
    if (!('Notification' in window)) return false;
    if (Notification.permission === 'granted') return true;
    if (Notification.permission === 'denied') return false;

    const permission = await Notification.requestPermission();
    return permission === 'granted';
}

export function sendNotification(title: string, options?: NotificationOptions): void {
    if (Notification.permission !== 'granted') return;

    // Use Service Worker if available
    if ('serviceWorker' in navigator && navigator.serviceWorker.controller) {
        navigator.serviceWorker.ready.then((reg) => {
            reg.showNotification(title, {
                icon: '/icons/icon-192.png',
                badge: '/icons/icon-192.png',
                vibrate: [200, 100, 200],
                ...options,
            } as NotificationOptions);
        });
    } else {
        new Notification(title, {
            icon: '/icons/icon-192.png',
            ...options,
        });
    }
}

/** 특정 시간에 알림 예약 (setTimeout 기반, 앱이 열려있을 때만 동작) */
export function scheduleNotification(title: string, datetime: Date, options?: NotificationOptions): number {
    const delay = datetime.getTime() - Date.now();
    if (delay <= 0) return -1;

    return window.setTimeout(() => {
        sendNotification(title, options);
    }, delay);
}
