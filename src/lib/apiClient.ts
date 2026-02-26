const API_URL = import.meta.env.VITE_API_URL ?? 'http://localhost:3001';

let accessToken: string | null = null;

export function setAccessToken(token: string | null) {
    accessToken = token;
}

export function getAccessToken(): string | null {
    return accessToken;
}

export async function api<T = any>(
    path: string,
    options: RequestInit = {},
): Promise<T> {
    const headers: Record<string, string> = {
        'Content-Type': 'application/json',
        ...((options.headers as Record<string, string>) ?? {}),
    };

    if (accessToken) {
        headers['Authorization'] = `Bearer ${accessToken}`;
    }

    const res = await fetch(`${API_URL}${path}`, {
        ...options,
        headers,
    });

    // 401 → token expired → try refresh
    if (res.status === 401 && accessToken) {
        try {
            const { useAuthStore } = await import('@/stores/authStore');
            await useAuthStore.getState().refreshToken();
            // Retry with new token
            if (accessToken) {
                headers['Authorization'] = `Bearer ${accessToken}`;
            }
            const retry = await fetch(`${API_URL}${path}`, { ...options, headers });
            if (!retry.ok) {
                throw new Error(`API ${retry.status}: ${await retry.text()}`);
            }
            return retry.json() as Promise<T>;
        } catch {
            // Refresh failed → force logout
            const { useAuthStore } = await import('@/stores/authStore');
            useAuthStore.getState().logout();
            throw new Error('Session expired');
        }
    }

    if (!res.ok) {
        const text = await res.text();
        throw new Error(`API ${res.status}: ${text}`);
    }

    return res.json() as Promise<T>;
}
