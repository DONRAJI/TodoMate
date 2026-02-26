import { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { usePreferenceStore } from '@/stores';
import { useAuthStore } from '@/stores/authStore';
import { useTranslation } from '@/hooks';
import { requestNotificationPermission } from '@/utils';

export function SettingsPage() {
    const { preferences, loadPreferences, updatePreferences } = usePreferenceStore();
    const { user, logout } = useAuthStore();
    const navigate = useNavigate();
    const { t } = useTranslation();

    useEffect(() => { loadPreferences(); }, [loadPreferences]);

    const handleNotificationToggle = async () => {
        if (!preferences.notificationsEnabled) {
            // 알림 켜기: 퍼미션 요청 시도 후 결과와 관계없이 preference 저장
            let granted = true;
            if ('Notification' in window) {
                granted = await requestNotificationPermission();
            }
            // 퍼미션 거부되어도 preference는 true로 저장 (사용자 의도 반영)
            // 실제 알림은 퍼미션에 따라 발송 여부가 결정됨
            await updatePreferences({ notificationsEnabled: true });
            if (!granted) {
                alert(
                    preferences.language === 'ko'
                        ? '브라우저 알림 권한이 거부되었습니다.\n브라우저 설정에서 수동으로 허용해주세요.'
                        : 'Notification permission denied.\nPlease allow manually in browser settings.'
                );
            }
        } else {
            await updatePreferences({ notificationsEnabled: false });
        }
    };

    return (
        <div className="mx-auto max-w-lg px-4 pt-8" id="settings-page">
            <h1 className="text-2xl font-bold text-surface-100 mb-6">{t('settings.title')}</h1>

            {/* Account */}
            <div className="glass rounded-2xl p-5 mb-4 animate-fade-in">
                {user ? (
                    <div className="flex items-center gap-4">
                        {user.photoURL && (
                            <img
                                src={user.photoURL}
                                alt=""
                                className="h-12 w-12 rounded-full ring-2 ring-primary-500/30"
                            />
                        )}
                        <div className="flex-1 min-w-0">
                            <p className="text-sm font-semibold text-surface-100 truncate">
                                {user.displayName ?? user.email ?? 'User'}
                            </p>
                            {user.email && (
                                <p className="text-xs text-surface-400 truncate">{user.email}</p>
                            )}
                        </div>
                        <button
                            onClick={async () => { await logout(); navigate('/login'); }}
                            className="rounded-lg bg-surface-800/60 px-3 py-1.5 text-xs font-medium text-surface-300 hover:text-surface-100 transition-all"
                            id="logout-btn"
                        >
                            {t('auth.logout')}
                        </button>
                    </div>
                ) : (
                    <div className="text-center">
                        <p className="text-sm text-surface-400 mb-3">{t('auth.loginPrompt')}</p>
                        <button
                            onClick={() => navigate('/login')}
                            className="rounded-xl bg-primary-600 px-6 py-2.5 text-sm font-medium text-white hover:bg-primary-500 transition-all"
                            id="settings-login-btn"
                        >
                            {t('auth.google')}
                        </button>
                    </div>
                )}
            </div>

            {/* App info */}
            <div className="glass rounded-2xl p-5 mb-4 text-center animate-fade-in">
                <div className="text-4xl mb-2">📋</div>
                <h2 className="text-lg font-bold text-surface-100">{t('app.name')}</h2>
                <p className="text-sm text-surface-400">v{import.meta.env.VITE_APP_VERSION || '1.0.0'}</p>
                <p className="text-xs text-surface-500 mt-1">{t('app.subtitle')}</p>
            </div>

            {/* Settings groups */}
            <div className="space-y-3 stagger">
                {/* Theme */}
                <SettingsSection title={t('settings.theme')}>
                    <div className="flex gap-2">
                        {(['dark', 'light', 'system'] as const).map((themeValue) => (
                            <button
                                key={themeValue}
                                onClick={() => updatePreferences({ theme: themeValue })}
                                className={`flex-1 rounded-xl py-2.5 text-sm font-medium transition-all ${preferences.theme === themeValue
                                    ? 'bg-primary-600 text-white'
                                    : 'bg-surface-800/60 text-surface-400 hover:text-surface-200'
                                    }`}
                            >
                                {t(`settings.theme.${themeValue}` as const)}
                            </button>
                        ))}
                    </div>
                </SettingsSection>

                {/* Language */}
                <SettingsSection title={t('settings.language')}>
                    <div className="flex gap-2">
                        {([
                            { value: 'ko' as const, label: '🇰🇷 한국어' },
                            { value: 'en' as const, label: '🇺🇸 English' },
                        ]).map(({ value, label }) => (
                            <button
                                key={value}
                                onClick={() => updatePreferences({ language: value })}
                                className={`flex-1 rounded-xl py-2.5 text-sm font-medium transition-all ${preferences.language === value
                                    ? 'bg-primary-600 text-white'
                                    : 'bg-surface-800/60 text-surface-400 hover:text-surface-200'
                                    }`}
                            >
                                {label}
                            </button>
                        ))}
                    </div>
                </SettingsSection>

                {/* Notifications */}
                <SettingsSection title={t('settings.notifications')}>
                    <div className="flex items-center justify-between">
                        <span className="text-sm text-surface-300">{t('settings.notifications.label')}</span>
                        <button
                            onClick={handleNotificationToggle}
                            className={`relative h-7 w-12 rounded-full transition-colors duration-200 ${preferences.notificationsEnabled ? 'bg-primary-600' : 'bg-surface-700'
                                }`}
                        >
                            <span
                                className={`absolute top-0.5 left-0.5 h-6 w-6 rounded-full bg-white shadow-md transition-transform duration-200 ${preferences.notificationsEnabled ? 'translate-x-5' : 'translate-x-0'
                                    }`}
                            />
                        </button>
                    </div>
                </SettingsSection>

                {/* Week start */}
                <SettingsSection title={t('settings.weekStart')}>
                    <div className="flex gap-2">
                        {([
                            { value: 0 as const, labelKey: 'settings.weekStart.sun' as const },
                            { value: 1 as const, labelKey: 'settings.weekStart.mon' as const },
                        ]).map(({ value, labelKey }) => (
                            <button
                                key={value}
                                onClick={() => updatePreferences({ weekStartsOn: value })}
                                className={`flex-1 rounded-xl py-2.5 text-sm font-medium transition-all ${preferences.weekStartsOn === value
                                    ? 'bg-primary-600 text-white'
                                    : 'bg-surface-800/60 text-surface-400 hover:text-surface-200'
                                    }`}
                            >
                                {t(labelKey)}
                            </button>
                        ))}
                    </div>
                </SettingsSection>

                {/* Default quick input type */}
                <SettingsSection title={t('settings.quickDefault')}>
                    <div className="flex gap-2">
                        {([
                            { value: 'task' as const, labelKey: 'settings.quickDefault.task' as const },
                            { value: 'event' as const, labelKey: 'settings.quickDefault.event' as const },
                            { value: 'memo' as const, labelKey: 'settings.quickDefault.memo' as const },
                        ]).map(({ value, labelKey }) => (
                            <button
                                key={value}
                                onClick={() => updatePreferences({ quickInputDefaultType: value })}
                                className={`flex-1 rounded-xl py-2.5 text-sm font-medium transition-all ${preferences.quickInputDefaultType === value
                                    ? 'bg-primary-600 text-white'
                                    : 'bg-surface-800/60 text-surface-400 hover:text-surface-200'
                                    }`}
                            >
                                {t(labelKey)}
                            </button>
                        ))}
                    </div>
                </SettingsSection>

                {/* PWA Install */}
                <SettingsSection title={t('settings.pwa')}>
                    <p className="text-sm text-surface-400 mb-3">
                        {t('settings.pwa.desc')}
                    </p>
                    <div className="space-y-2 text-xs text-surface-500">
                        <p>• <strong>{t('settings.pwa.galaxy')}</strong></p>
                        <p>• <strong>{t('settings.pwa.samsung')}</strong></p>
                        <p>• <strong>{t('settings.pwa.ios')}</strong></p>
                    </div>
                </SettingsSection>

                {/* Data */}
                <SettingsSection title={t('settings.data')}>
                    <p className="text-xs text-surface-500 mb-3">
                        {t('settings.data.desc')}
                    </p>
                    <button
                        onClick={async () => {
                            if (confirm(t('settings.data.confirm'))) {
                                const dbs = await indexedDB.databases();
                                dbs.forEach((db) => { if (db.name) indexedDB.deleteDatabase(db.name); });
                                window.location.reload();
                            }
                        }}
                        className="w-full rounded-xl bg-danger/10 py-2.5 text-sm font-medium text-danger transition-all hover:bg-danger/20"
                        id="reset-data-btn"
                    >
                        {t('settings.data.reset')}
                    </button>
                </SettingsSection>
            </div>
        </div>
    );
}

function SettingsSection({ title, children }: { title: string; children: React.ReactNode }) {
    return (
        <div className="glass rounded-2xl p-4">
            <h3 className="text-sm font-semibold text-surface-300 mb-3">{title}</h3>
            {children}
        </div>
    );
}
