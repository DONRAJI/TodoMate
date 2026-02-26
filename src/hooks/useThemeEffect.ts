import { useEffect } from 'react';
import { usePreferenceStore } from '@/stores';

/**
 * 테마를 DOM에 실제로 적용하는 훅.
 * <html> 요소에 data-theme 속성을 설정하고,
 * CSS 커스텀 프로퍼티를 통해 라이트/다크 모드를 전환합니다.
 */
export function useThemeEffect() {
    const theme = usePreferenceStore((s) => s.preferences.theme);

    useEffect(() => {
        const root = document.documentElement;

        const applyTheme = (mode: 'dark' | 'light') => {
            root.setAttribute('data-theme', mode);
            // 메타 태그 업데이트 (브라우저 상태바 색상)
            const meta = document.querySelector('meta[name="theme-color"]');
            if (meta) {
                meta.setAttribute('content', mode === 'dark' ? '#0f172a' : '#f8fafc');
            }
        };

        if (theme === 'system') {
            const mq = window.matchMedia('(prefers-color-scheme: dark)');
            applyTheme(mq.matches ? 'dark' : 'light');

            const handler = (e: MediaQueryListEvent) => applyTheme(e.matches ? 'dark' : 'light');
            mq.addEventListener('change', handler);
            return () => mq.removeEventListener('change', handler);
        } else {
            applyTheme(theme);
        }
    }, [theme]);
}
