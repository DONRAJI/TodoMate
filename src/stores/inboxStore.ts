import { create } from 'zustand';
import type { InboxItem, EntityType, InboxSource } from '@/types';
import { inboxRepository, generateId, taskRepository, eventRepository, memoRepository } from '@/data/repository';
import { parseNaturalInput } from '@/utils/parser';
import type { Task, CalendarEvent, Memo } from '@/types';

interface InboxState {
    items: InboxItem[];
    loading: boolean;
    loadItems: () => Promise<void>;
    addItem: (rawText: string, source?: InboxSource) => Promise<InboxItem>;
    resolveItem: (id: string, targetType: EntityType) => Promise<void>;
    dismissItem: (id: string) => Promise<void>;
}

export const useInboxStore = create<InboxState>((set, get) => ({
    items: [],
    loading: false,

    async loadItems() {
        set({ loading: true });
        const items = await inboxRepository.getUnresolved();
        set({ items, loading: false });
    },

    async addItem(rawText: string, source: InboxSource = 'manual') {
        const now = new Date().toISOString();
        const parsed = parseNaturalInput(rawText);
        const item: InboxItem = {
            id: generateId(),
            type: 'inbox',
            rawText,
            parsed,
            source,
            resolved: false,
            createdAt: now,
            updatedAt: now,
        };
        await inboxRepository.create(item);
        set({ items: [item, ...get().items] });
        return item;
    },

    async resolveItem(id: string, targetType: EntityType) {
        const item = get().items.find((i) => i.id === id);
        if (!item) return;

        const now = new Date().toISOString();
        let entityId = generateId();

        // 파싱 결과를 기반으로 해당 타입의 엔티티를 생성
        if (targetType === 'task') {
            const task: Task = {
                id: entityId,
                type: 'task',
                title: item.parsed.title || item.rawText,
                status: 'todo',
                priority: item.parsed.priority ?? 'medium',
                dueDate: item.parsed.date,
                dueTime: item.parsed.time,
                tags: [],
                repeat: 'none',
                createdAt: now,
                updatedAt: now,
            };
            await taskRepository.create(task);
        } else if (targetType === 'event') {
            const today = new Date().toISOString().split('T')[0];
            const event: CalendarEvent = {
                id: entityId,
                type: 'event',
                title: item.parsed.title || item.rawText,
                startDate: item.parsed.date ?? today,
                startTime: item.parsed.time,
                repeat: 'none',
                createdAt: now,
                updatedAt: now,
            };
            await eventRepository.create(event);
        } else if (targetType === 'memo') {
            const memo: Memo = {
                id: entityId,
                type: 'memo',
                title: item.parsed.title || item.rawText,
                content: item.rawText,
                tags: [],
                pinned: false,
                createdAt: now,
                updatedAt: now,
            };
            await memoRepository.create(memo);
        }

        await inboxRepository.resolve(id, targetType, entityId);
        set({ items: get().items.filter((i) => i.id !== id) });
    },

    async dismissItem(id: string) {
        await inboxRepository.delete(id);
        set({ items: get().items.filter((i) => i.id !== id) });
    },
}));
