import { create } from 'zustand';
import type { CalendarEvent, RepeatRule } from '@/types';
import { eventRepository, generateId } from '@/data';

interface EventState {
    events: CalendarEvent[];
    isLoading: boolean;
    selectedDate: string; // YYYY-MM-DD

    loadEvents: () => Promise<void>;
    addEvent: (input: Partial<CalendarEvent> & { title: string; startDate: string }) => Promise<CalendarEvent>;
    updateEvent: (id: string, updates: Partial<CalendarEvent>) => Promise<void>;
    deleteEvent: (id: string) => Promise<void>;
    setSelectedDate: (date: string) => void;
}

export const useEventStore = create<EventState>((set, get) => ({
    events: [],
    isLoading: false,
    selectedDate: new Date().toISOString().split('T')[0],

    async loadEvents() {
        set({ isLoading: true });
        const events = await eventRepository.getAll();
        set({ events, isLoading: false });
    },

    async addEvent(input) {
        const now = new Date().toISOString();
        const event: CalendarEvent = {
            id: generateId(),
            type: 'event',
            title: input.title,
            description: input.description ?? '',
            startDate: input.startDate,
            startTime: input.startTime,
            endDate: input.endDate,
            endTime: input.endTime,
            location: input.location,
            repeat: input.repeat ?? ('none' as RepeatRule),
            color: input.color ?? '#6366f1',
            createdAt: now,
            updatedAt: now,
        };
        await eventRepository.create(event);
        set({ events: [...get().events, event] });
        return event;
    },

    async updateEvent(id, updates) {
        const existing = get().events.find((e) => e.id === id);
        if (!existing) return;
        const updated = { ...existing, ...updates, updatedAt: new Date().toISOString() };
        await eventRepository.update(updated);
        set({ events: get().events.map((e) => (e.id === id ? updated : e)) });
    },

    async deleteEvent(id) {
        await eventRepository.delete(id);
        set({ events: get().events.filter((e) => e.id !== id) });
    },

    setSelectedDate(date: string) {
        set({ selectedDate: date });
    },
}));
