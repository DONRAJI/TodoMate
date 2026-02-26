import { create } from 'zustand';
import type { UserPreference } from '@/types';
import { preferencesRepository } from '@/data';

interface PreferenceState {
    preferences: UserPreference;
    isLoading: boolean;

    loadPreferences: () => Promise<void>;
    updatePreferences: (updates: Partial<UserPreference>) => Promise<void>;
}

const DEFAULT_PREFS: UserPreference = {
    id: 'user_preference',
    theme: 'dark',
    language: 'ko',
    defaultView: 'home',
    notificationsEnabled: true,
    quickInputDefaultType: 'task',
    weekStartsOn: 1,
};

export const usePreferenceStore = create<PreferenceState>((set) => ({
    preferences: DEFAULT_PREFS,
    isLoading: false,

    async loadPreferences() {
        set({ isLoading: true });
        const prefs = await preferencesRepository.get();
        set({ preferences: prefs, isLoading: false });
    },

    async updatePreferences(updates) {
        const saved = await preferencesRepository.save(updates);
        set({ preferences: saved });
    },
}));
