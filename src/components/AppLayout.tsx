import { NavLink, Outlet } from 'react-router-dom';
import { useTranslation } from '@/hooks';
import type { TranslationKey } from '@/hooks';
import { useSyncStore } from '@/stores/syncStore';

const NAV_ITEMS: { to: string; icon: string; labelKey: TranslationKey; id: string }[] = [
    { to: '/', icon: '🏠', labelKey: 'nav.home', id: 'nav-home' },
    { to: '/tasks', icon: '✅', labelKey: 'nav.tasks', id: 'nav-tasks' },
    { to: '/calendar', icon: '📅', labelKey: 'nav.calendar', id: 'nav-calendar' },
    { to: '/notes', icon: '📝', labelKey: 'nav.notes', id: 'nav-notes' },
    { to: '/settings', icon: '⚙️', labelKey: 'nav.settings', id: 'nav-settings' },
];

const SYNC_ICONS: Record<string, string> = {
    idle: '',
    syncing: '🔄',
    success: '☁️',
    error: '⚠️',
    offline: '📴',
};

export function AppLayout() {
    const { t } = useTranslation();
    const syncStatus = useSyncStore((s) => s.status);
    const pendingCount = useSyncStore((s) => s.pendingCount);

    return (
        <div className="flex min-h-[100dvh] flex-col">
            {/* Sync status indicator */}
            {syncStatus !== 'idle' && (
                <div className={`fixed top-0 left-0 right-0 z-50 flex items-center justify-center gap-2 py-1 text-xs font-medium transition-all duration-300 ${syncStatus === 'syncing' ? 'bg-primary-600/20 text-primary-300' :
                        syncStatus === 'error' ? 'bg-danger/20 text-danger' :
                            syncStatus === 'offline' ? 'bg-surface-700/80 text-surface-400' :
                                'bg-emerald-600/20 text-emerald-300'
                    }`}>
                    <span>{SYNC_ICONS[syncStatus]}</span>
                    <span>
                        {syncStatus === 'syncing' && '동기화 중...'}
                        {syncStatus === 'success' && '동기화 완료'}
                        {syncStatus === 'error' && '동기화 실패'}
                        {syncStatus === 'offline' && `오프라인${pendingCount > 0 ? ` · ${pendingCount}개 대기` : ''}`}
                    </span>
                </div>
            )}

            {/* Main content */}
            <main className="flex-1 pb-safe">
                <Outlet />
            </main>

            {/* Bottom navigation */}
            <nav className="fixed bottom-0 left-0 right-0 z-50 glass border-t border-surface-700/30">
                <div className="mx-auto flex max-w-lg items-center justify-around">
                    {NAV_ITEMS.map((item) => (
                        <NavLink
                            key={item.to}
                            to={item.to}
                            id={item.id}
                            end={item.to === '/'}
                            className={({ isActive }) =>
                                `flex flex-col items-center gap-0.5 px-3 py-2.5 text-xs transition-all duration-200 ${isActive
                                    ? 'text-primary-400 scale-105'
                                    : 'text-surface-500 hover:text-surface-300'
                                }`
                            }
                        >
                            <span className="text-xl leading-none">{item.icon}</span>
                            <span className="font-medium">{t(item.labelKey)}</span>
                        </NavLink>
                    ))}
                </div>

                {/* Safe area spacer for iPhones */}
                <div className="h-[env(safe-area-inset-bottom)]" />
            </nav>
        </div>
    );
}
