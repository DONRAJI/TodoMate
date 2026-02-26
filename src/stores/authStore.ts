import { create } from 'zustand';
import {
    signInWithPopup,
    GoogleAuthProvider,
    signOut,
    onAuthStateChanged,
    type User as FirebaseUser,
} from 'firebase/auth';
import { firebaseAuth } from '@/lib/firebase';
import { api, setAccessToken } from '@/lib/apiClient';

export interface AuthUser {
    id: string;           // server userId
    firebaseUid: string;
    email: string | null;
    displayName: string | null;
    photoURL: string | null;
}

interface AuthState {
    user: AuthUser | null;
    isLoading: boolean;
    isGuest: boolean;     // 로그인 안 한 상태 (오프라인 전용)

    /** Google 로그인 */
    loginWithGoogle: () => Promise<void>;
    /** 로그아웃 */
    logout: () => Promise<void>;
    /** Firebase idToken → server accessToken 갱신 */
    refreshToken: () => Promise<void>;
    /** Firebase 상태 감시 시작 (앱 시작 시 1회) */
    initAuth: () => void;
    /** 게스트 모드 진입 */
    continueAsGuest: () => void;
}

const googleProvider = new GoogleAuthProvider();

export const useAuthStore = create<AuthState>((set) => ({
    user: null,
    isLoading: true,
    isGuest: false,

    async loginWithGoogle() {
        try {
            set({ isLoading: true });
            const result = await signInWithPopup(firebaseAuth, googleProvider);
            await exchangeToken(result.user);
        } catch (err) {
            console.error('Login failed:', err);
            set({ isLoading: false });
            throw err;
        }
    },

    async logout() {
        try {
            await signOut(firebaseAuth);
        } catch { /* ignore */ }
        setAccessToken(null);
        set({ user: null, isGuest: false, isLoading: false });
    },

    async refreshToken() {
        const fbUser = firebaseAuth.currentUser;
        if (!fbUser) return;
        const idToken = await fbUser.getIdToken(true);
        const data = await api<{ accessToken: string }>('/auth/refresh', {
            method: 'POST',
            body: JSON.stringify({ idToken }),
        });
        setAccessToken(data.accessToken);
    },

    initAuth() {
        onAuthStateChanged(firebaseAuth, async (fbUser: FirebaseUser | null) => {
            if (fbUser) {
                try {
                    await exchangeToken(fbUser);
                } catch {
                    // Server unavailable → still set basic info from Firebase
                    set({
                        user: {
                            id: '',
                            firebaseUid: fbUser.uid,
                            email: fbUser.email,
                            displayName: fbUser.displayName,
                            photoURL: fbUser.photoURL,
                        },
                        isGuest: false,
                        isLoading: false,
                    });
                }
            } else {
                // 로그아웃 상태
                setAccessToken(null);
                set({ user: null, isLoading: false });
            }
        });
    },

    continueAsGuest() {
        set({ user: null, isGuest: true, isLoading: false });
    },
}));

/** Firebase user → server login → set token + user state */
async function exchangeToken(fbUser: FirebaseUser) {
    const idToken = await fbUser.getIdToken();
    try {
        const data = await api<{ accessToken: string; user: AuthUser }>('/auth/login', {
            method: 'POST',
            body: JSON.stringify({
                idToken,
                firebaseUid: fbUser.uid,
                email: fbUser.email,
                displayName: fbUser.displayName,
                photoURL: fbUser.photoURL,
            }),
        });
        setAccessToken(data.accessToken);
        useAuthStore.setState({
            user: data.user,
            isGuest: false,
            isLoading: false,
        });
    } catch {
        // Server unavailable — set basic Firebase info
        useAuthStore.setState({
            user: {
                id: '',
                firebaseUid: fbUser.uid,
                email: fbUser.email,
                displayName: fbUser.displayName,
                photoURL: fbUser.photoURL,
            },
            isGuest: false,
            isLoading: false,
        });
    }
}
