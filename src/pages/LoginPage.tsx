import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuthStore } from '@/stores/authStore';
import { useTranslation } from '@/hooks';

export function LoginPage() {
    const { user, isGuest, loginWithGoogle, continueAsGuest, isLoading } = useAuthStore();
    const { t } = useTranslation();
    const navigate = useNavigate();
    const [error, setError] = useState<string | null>(null);

    // 로그인 성공 또는 게스트 모드 진입 시 → 이전 페이지 또는 홈으로 이동
    useEffect(() => {
        if (user || isGuest) {
            navigate(-1);
            // -1이 안 먹힐 경우 (직접 /login으로 진입) 대비
            const timeout = setTimeout(() => {
                if (window.location.pathname === '/login') {
                    navigate('/', { replace: true });
                }
            }, 100);
            return () => clearTimeout(timeout);
        }
    }, [user, isGuest, navigate]);

    const handleGoogleLogin = async () => {
        setError(null);
        try {
            await loginWithGoogle();
        } catch (err: any) {
            if (err?.code === 'auth/popup-closed-by-user') return;
            setError(
                err?.message ?? t('auth.error'),
            );
        }
    };

    return (
        <div className="flex min-h-[100dvh] items-center justify-center px-6">
            <div className="w-full max-w-sm animate-slide-up">
                {/* Back button */}
                <button
                    onClick={() => navigate(-1)}
                    className="mb-6 flex items-center gap-1.5 text-sm text-surface-400 hover:text-surface-200 transition-colors"
                    id="login-back-btn"
                >
                    <span className="text-lg">←</span>
                    뒤로가기
                </button>

                {/* Logo */}
                <div className="text-center mb-10">
                    <div className="text-6xl mb-4 animate-pulse-slow">📋</div>
                    <h1 className="text-3xl font-bold text-surface-100 tracking-tight">
                        TodoMate
                    </h1>
                    <p className="text-surface-400 mt-2 text-sm">
                        {t('app.subtitle')}
                    </p>
                </div>

                {/* Login card */}
                <div className="glass rounded-2xl p-6 space-y-4">
                    {/* Google login */}
                    <button
                        onClick={handleGoogleLogin}
                        disabled={isLoading}
                        className="w-full flex items-center justify-center gap-3 rounded-xl bg-white py-3.5 text-sm font-semibold text-gray-700 shadow-lg transition-all hover:shadow-xl hover:scale-[1.02] active:scale-[0.98] disabled:opacity-50"
                        id="google-login-btn"
                    >
                        <svg className="h-5 w-5" viewBox="0 0 24 24">
                            <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.32v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.1z" />
                            <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
                            <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" />
                            <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" />
                        </svg>
                        {isLoading ? t('auth.loading') : t('auth.google')}
                    </button>

                    {/* Divider */}
                    <div className="flex items-center gap-3">
                        <div className="flex-1 h-px bg-surface-700/50" />
                        <span className="text-xs text-surface-500">{t('auth.or')}</span>
                        <div className="flex-1 h-px bg-surface-700/50" />
                    </div>

                    {/* Guest mode */}
                    <button
                        onClick={continueAsGuest}
                        disabled={isLoading}
                        className="w-full rounded-xl bg-surface-800/60 py-3 text-sm font-medium text-surface-300 transition-all hover:bg-surface-700/60 hover:text-surface-100 disabled:opacity-50"
                        id="guest-btn"
                    >
                        {t('auth.guest')}
                    </button>
                </div>

                {/* Error */}
                {error && (
                    <div className="mt-4 rounded-xl bg-danger/10 px-4 py-3 text-sm text-danger text-center animate-fade-in">
                        {error}
                    </div>
                )}

                {/* Footer */}
                <p className="text-center text-xs text-surface-600 mt-8">
                    {t('auth.footer')}
                </p>
            </div>
        </div>
    );
}
