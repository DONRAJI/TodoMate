/**
 * Assist Engine — 규칙 기반 비서 제안 생성
 * AI 없이 데이터 패턴을 분석하여 actionable 제안 카드를 만든다.
 */
import type { Task, CalendarEvent, InboxItem } from '@/types';

// ── Suggestion 타입 ──────────────────────────
export type SuggestionType = 'remind' | 'reschedule' | 'convert' | 'focus' | 'inbox_nudge' | 'start_now';

export interface Suggestion {
    id: string;
    type: SuggestionType;
    icon: string;
    message: string;
    actionLabel: string;
    priority: number;          // 높을수록 먼저 표시
    relatedEntityId?: string;
    onAccept: () => void;
    onDismiss: () => void;
}

// ── 헬퍼 ─────────────────────────────────────
function formatDate(d: Date): string {
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

// ── 메인 제안 생성 함수 ──────────────────────
export function generateSuggestions({
    tasks,
    events,
    inboxItems,
    onRescheduleTask,
    onAddReminder,
    onStartTask,
    onDismiss,
}: {
    tasks: Task[];
    events: CalendarEvent[];
    inboxItems: InboxItem[];
    onRescheduleTask: (taskId: string, newDate: string) => void;
    onAddReminder: (title: string, datetime: string) => void;
    onStartTask: (taskId: string) => void;
    onDismiss: (suggestionId: string) => void;
}): Suggestion[] {
    const suggestions: Suggestion[] = [];
    const today = formatDate(new Date());
    const now = new Date();

    const tomorrow = new Date(now);
    tomorrow.setDate(tomorrow.getDate() + 1);
    const tomorrowStr = formatDate(tomorrow);

    // ── 1. 기한 지난 할일 (overdue) → 오늘로 변경 제안
    const overdueTasks = tasks.filter(
        (t) => t.dueDate && t.dueDate < today && t.status !== 'done'
    );
    for (const task of overdueTasks.slice(0, 2)) {
        suggestions.push({
            id: `overdue-${task.id}`,
            type: 'reschedule',
            icon: '⏰',
            message: `기한이 지났어요: "${task.title}" → 오늘로 변경할까요?`,
            actionLabel: '오늘로 변경',
            priority: 100,
            relatedEntityId: task.id,
            onAccept: () => onRescheduleTask(task.id, today),
            onDismiss: () => onDismiss(`overdue-${task.id}`),
        });
    }

    // ── 2. 마감 임박 (내일까지) → 지금 시작 제안
    const dueSoonTasks = tasks.filter(
        (t) => t.dueDate && (t.dueDate === today || t.dueDate === tomorrowStr) && t.status === 'todo'
    );
    for (const task of dueSoonTasks.slice(0, 2)) {
        const isToday = task.dueDate === today;
        suggestions.push({
            id: `duesoon-${task.id}`,
            type: 'start_now',
            icon: isToday ? '🔥' : '⚡',
            message: isToday
                ? `오늘 마감: "${task.title}" → 지금 시작할까요?`
                : `내일 마감: "${task.title}" → 지금 시작하면 좋겠어요!`,
            actionLabel: '시작하기',
            priority: isToday ? 90 : 80,
            relatedEntityId: task.id,
            onAccept: () => onStartTask(task.id),
            onDismiss: () => onDismiss(`duesoon-${task.id}`),
        });
    }

    // ── 3. 오늘 이벤트 알림 미등록 → 알림 추가 제안
    const todayEvents = events.filter(
        (e) => e.startDate === today && e.startTime
    );
    for (const event of todayEvents.slice(0, 2)) {
        if (event.startTime) {
            const [h, m] = event.startTime.split(':').map(Number);
            const reminderTime = new Date(now);
            reminderTime.setHours(h, m - 30, 0, 0); // 30분 전

            if (reminderTime > now) {
                const reminderStr = `${String(reminderTime.getHours()).padStart(2, '0')}:${String(reminderTime.getMinutes()).padStart(2, '0')}`;
                suggestions.push({
                    id: `event-remind-${event.id}`,
                    type: 'remind',
                    icon: '🔔',
                    message: `"${event.title}" ${event.startTime} → 30분 전 알림 추가할까요?`,
                    actionLabel: '알림 추가',
                    priority: 70,
                    relatedEntityId: event.id,
                    onAccept: () => onAddReminder(event.title, `${today}T${reminderStr}:00`),
                    onDismiss: () => onDismiss(`event-remind-${event.id}`),
                });
            }
        }
    }

    // ── 4. 이번주 일정 많음 → 집중 시간 블록 제안
    const endOfWeek = new Date(now);
    endOfWeek.setDate(endOfWeek.getDate() + (7 - endOfWeek.getDay()));
    const endOfWeekStr = formatDate(endOfWeek);
    const weekEvents = events.filter(
        (e) => e.startDate >= today && e.startDate <= endOfWeekStr
    );
    if (weekEvents.length >= 3) {
        suggestions.push({
            id: 'focus-block',
            type: 'focus',
            icon: '🧘',
            message: `이번주 일정이 ${weekEvents.length}개나 있어요 → 집중 시간 1시간 블록 만들까요?`,
            actionLabel: '집중 블록 추가',
            priority: 40,
            onAccept: () => {
                // 내일 오전 9시에 30분 집중 블록 이벤트 생성
                onAddReminder('🧘 집중 시간', `${tomorrowStr}T09:00:00`);
            },
            onDismiss: () => onDismiss('focus-block'),
        });
    }

    // ── 5. 완료 안 한 오늘 할일 → 리마인드 제안
    const pendingToday = tasks.filter(
        (t) => t.dueDate === today && t.status !== 'done'
    );
    if (pendingToday.length >= 2 && now.getHours() < 20) {
        suggestions.push({
            id: 'remind-pending',
            type: 'remind',
            icon: '📋',
            message: `오늘 할일 ${pendingToday.length}개 남았어요 → 저녁 8시에 리마인드할까요?`,
            actionLabel: '리마인드 설정',
            priority: 50,
            onAccept: () => onAddReminder(`오늘 할일 ${pendingToday.length}개 미완료`, `${today}T20:00:00`),
            onDismiss: () => onDismiss('remind-pending'),
        });
    }

    // ── 6. 인박스 미처리 → 정리 제안
    if (inboxItems.length > 0) {
        suggestions.push({
            id: 'inbox-nudge',
            type: 'inbox_nudge',
            icon: '📥',
            message: `인박스에 ${inboxItems.length}개 정리 안 된 항목이 있어요`,
            actionLabel: '정리하기',
            priority: 30,
            onAccept: () => {
                // 인박스 섹션으로 스크롤
                document.getElementById('inbox-section')?.scrollIntoView({ behavior: 'smooth' });
            },
            onDismiss: () => onDismiss('inbox-nudge'),
        });
    }

    // 우선순위 정렬, 최대 5개
    return suggestions
        .sort((a, b) => b.priority - a.priority)
        .slice(0, 5);
}
