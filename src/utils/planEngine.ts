/**
 * Plan My Day Engine — 규칙 기반 하루 스케줄러
 * 오늘의 할일 + 일정을 분석하여 시간 블록 계획을 생성한다.
 */
import type { Task, CalendarEvent } from '@/types';

// ── 타입 ─────────────────────────────────────
export interface PlanBlock {
    id: string;
    time: string;           // HH:mm
    endTime: string;        // HH:mm
    title: string;
    type: 'task' | 'event' | 'break';
    priority?: 'high' | 'medium' | 'low';
    entityId?: string;      // 원본 Task/Event ID
    color: string;
}

export interface DayPlan {
    morning: PlanBlock[];   // 06:00~12:00
    afternoon: PlanBlock[]; // 12:00~18:00
    evening: PlanBlock[];   // 18:00~22:00
    summary: string;
}

// ── 헬퍼 ─────────────────────────────────────
function timeToMinutes(time: string): number {
    const [h, m] = time.split(':').map(Number);
    return h * 60 + m;
}

function minutesToTime(mins: number): string {
    const h = Math.floor(mins / 60);
    const m = mins % 60;
    return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

function getPeriod(time: string): 'morning' | 'afternoon' | 'evening' {
    const mins = timeToMinutes(time);
    if (mins < 720) return 'morning';   // before 12:00
    if (mins < 1080) return 'afternoon'; // before 18:00
    return 'evening';
}

// ── 메인 함수 ────────────────────────────────
export function generateDayPlan(
    tasks: Task[],
    events: CalendarEvent[],
    date: string
): DayPlan {
    const plan: DayPlan = {
        morning: [],
        afternoon: [],
        evening: [],
        summary: '',
    };

    // 1. 오늘 이벤트를 "고정 블록"으로 먼저 배치
    const todayEvents = events
        .filter((e) => e.startDate === date && e.startTime)
        .sort((a, b) => (a.startTime ?? '').localeCompare(b.startTime ?? ''));

    const occupiedSlots: { start: number; end: number }[] = [];

    for (const event of todayEvents) {
        const startMins = timeToMinutes(event.startTime!);
        const endMins = event.endTime ? timeToMinutes(event.endTime) : startMins + 60; // 기본 1시간

        const block: PlanBlock = {
            id: `event-${event.id}`,
            time: event.startTime!,
            endTime: minutesToTime(endMins),
            title: event.title,
            type: 'event',
            entityId: event.id,
            color: event.color ?? '#6366f1',
        };

        plan[getPeriod(event.startTime!)].push(block);
        occupiedSlots.push({ start: startMins, end: endMins });
    }

    // 2. 이벤트 없는 할일도 포함 (날짜 무관하게 미완료 할일)
    const pendingTasks = tasks
        .filter((t) => t.status !== 'done' && !t.deletedAt)
        .sort((a, b) => {
            // 우선순위 정렬: high > medium > low
            const priorityOrder = { high: 0, medium: 1, low: 2 };
            const pa = priorityOrder[a.priority] ?? 1;
            const pb = priorityOrder[b.priority] ?? 1;
            if (pa !== pb) return pa - pb;
            // 마감일 순
            if (a.dueDate && b.dueDate) return a.dueDate.localeCompare(b.dueDate);
            if (a.dueDate) return -1;
            if (b.dueDate) return 1;
            return 0;
        });

    // 3. 빈 시간대에 할일 배분
    // 사용 가능한 시간대: 09:00~12:00, 13:00~18:00, 19:00~21:00
    const availableSlots = [
        { start: 540, end: 720 },   // 09:00~12:00 (오전)
        { start: 780, end: 1080 },  // 13:00~18:00 (오후)
        { start: 1140, end: 1260 }, // 19:00~21:00 (저녁)
    ];

    const freeSlots: { start: number; end: number }[] = [];

    for (const slot of availableSlots) {
        let cursor = slot.start;
        // 이 슬롯과 겹치는 이벤트 찾기
        const conflicting = occupiedSlots
            .filter((o) => o.start < slot.end && o.end > slot.start)
            .sort((a, b) => a.start - b.start);

        for (const conflict of conflicting) {
            if (cursor < conflict.start) {
                freeSlots.push({ start: cursor, end: conflict.start });
            }
            cursor = Math.max(cursor, conflict.end);
        }
        if (cursor < slot.end) {
            freeSlots.push({ start: cursor, end: slot.end });
        }
    }

    // 각 할일에 30분씩 할당
    let slotIdx = 0;
    let slotCursor = freeSlots[0]?.start ?? 540;
    const TASK_DURATION = 30; // 30분 블록

    for (const task of pendingTasks) {
        if (slotIdx >= freeSlots.length) break;

        const currentSlot = freeSlots[slotIdx];
        if (slotCursor + TASK_DURATION > currentSlot.end) {
            slotIdx++;
            if (slotIdx >= freeSlots.length) break;
            slotCursor = freeSlots[slotIdx].start;
        }

        const startTime = minutesToTime(slotCursor);
        const endTime = minutesToTime(slotCursor + TASK_DURATION);

        const block: PlanBlock = {
            id: `task-${task.id}`,
            time: startTime,
            endTime,
            title: task.title,
            type: 'task',
            priority: task.priority,
            entityId: task.id,
            color: task.priority === 'high' ? '#ef4444' : task.priority === 'medium' ? '#f59e0b' : '#6b7280',
        };

        plan[getPeriod(startTime)].push(block);
        slotCursor += TASK_DURATION;
    }

    // 4. 시간순 정렬
    for (const period of ['morning', 'afternoon', 'evening'] as const) {
        plan[period].sort((a, b) => a.time.localeCompare(b.time));
    }

    // 5. 요약 생성
    const totalTasks = plan.morning.filter((b) => b.type === 'task').length
        + plan.afternoon.filter((b) => b.type === 'task').length
        + plan.evening.filter((b) => b.type === 'task').length;
    const totalEvents = todayEvents.length;
    plan.summary = `할일 ${totalTasks}개 · 일정 ${totalEvents}개 배치 완료`;

    return plan;
}
