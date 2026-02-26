import { create } from 'zustand';
import type { Memo } from '@/types';
import { memoRepository, generateId } from '@/data';

interface MemoState {
    memos: Memo[];
    isLoading: boolean;

    loadMemos: () => Promise<void>;
    addMemo: (input: Partial<Memo> & { title: string }) => Promise<Memo>;
    updateMemo: (id: string, updates: Partial<Memo>) => Promise<void>;
    togglePin: (id: string) => Promise<void>;
    deleteMemo: (id: string) => Promise<void>;
}

export const useMemoStore = create<MemoState>((set, get) => ({
    memos: [],
    isLoading: false,

    async loadMemos() {
        set({ isLoading: true });
        const memos = await memoRepository.getAll();
        set({ memos, isLoading: false });
    },

    async addMemo(input) {
        const now = new Date().toISOString();
        const memo: Memo = {
            id: generateId(),
            type: 'memo',
            title: input.title,
            content: input.content ?? '',
            tags: input.tags ?? [],
            pinned: input.pinned ?? false,
            createdAt: now,
            updatedAt: now,
        };
        await memoRepository.create(memo);
        set({ memos: [...get().memos, memo] });
        return memo;
    },

    async updateMemo(id, updates) {
        const existing = get().memos.find((m) => m.id === id);
        if (!existing) return;
        const updated = { ...existing, ...updates, updatedAt: new Date().toISOString() };
        await memoRepository.update(updated);
        set({ memos: get().memos.map((m) => (m.id === id ? updated : m)) });
    },

    async togglePin(id) {
        const existing = get().memos.find((m) => m.id === id);
        if (!existing) return;
        const updated = { ...existing, pinned: !existing.pinned, updatedAt: new Date().toISOString() };
        await memoRepository.update(updated);
        set({ memos: get().memos.map((m) => (m.id === id ? updated : m)) });
    },

    async deleteMemo(id) {
        await memoRepository.delete(id);
        set({ memos: get().memos.filter((m) => m.id !== id) });
    },
}));
