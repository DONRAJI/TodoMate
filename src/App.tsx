import { useEffect } from 'react';
import { RouterProvider } from 'react-router-dom';
import { QueryProvider } from '@/providers';
import { router } from '@/router';
import { useThemeEffect, useSyncEffect } from '@/hooks';
import { useAuthStore } from '@/stores/authStore';

function ThemeWrapper({ children }: { children: React.ReactNode }) {
    useThemeEffect();
    return <>{children}</>;
}

function AuthInitializer({ children }: { children: React.ReactNode }) {
    const initAuth = useAuthStore((s) => s.initAuth);

    useEffect(() => {
        initAuth();
    }, [initAuth]);

    return <>{children}</>;
}

function SyncManager({ children }: { children: React.ReactNode }) {
    useSyncEffect();
    return <>{children}</>;
}

export default function App() {
    return (
        <QueryProvider>
            <AuthInitializer>
                <SyncManager>
                    <ThemeWrapper>
                        <RouterProvider router={router} />
                    </ThemeWrapper>
                </SyncManager>
            </AuthInitializer>
        </QueryProvider>
    );
}
