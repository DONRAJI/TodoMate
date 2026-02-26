// ── Entity Types ─────────────────────────────
export type EntityType = 'task' | 'event' | 'memo' | 'reminder';
export type Priority = 'low' | 'medium' | 'high';
export type TaskStatus = 'todo' | 'in_progress' | 'done';
export type RepeatRule = 'none' | 'daily' | 'weekly' | 'monthly' | 'yearly';

/** Base fields shared across all entities */
export interface BaseEntity {
    id: string;
    createdAt: string;   // ISO 8601
    updatedAt: string;   // ISO 8601
    deletedAt?: string;  // soft delete
}

/** 할일 */
export interface Task extends BaseEntity {
    type: 'task';
    title: string;
    description?: string;
    status: TaskStatus;
    priority: Priority;
    dueDate?: string;      // ISO 8601 date
    dueTime?: string;      // HH:mm
    tags: string[];
    completedAt?: string;
    repeat: RepeatRule;          // 반복 규칙
    repeatSourceId?: string;     // 원본 반복 Task ID
}

/** 캘린더 이벤트 */
export interface CalendarEvent extends BaseEntity {
    type: 'event';
    title: string;
    description?: string;
    startDate: string;     // ISO 8601
    startTime?: string;    // HH:mm
    endDate?: string;      // ISO 8601
    endTime?: string;      // HH:mm
    location?: string;
    repeat: RepeatRule;
    color?: string;
}

/** 메모 */
export interface Memo extends BaseEntity {
    type: 'memo';
    title: string;
    content: string;
    tags: string[];
    pinned: boolean;
}

/** 알림 */
export interface Reminder extends BaseEntity {
    type: 'reminder';
    title: string;
    datetime: string;      // ISO 8601
    linkedEntityId?: string;
    linkedEntityType?: EntityType;
    dismissed: boolean;
}

/** 인박스 아이템 (미분류 수집함) */
export type InboxSource = 'manual' | 'share' | 'clipboard';
export interface InboxItem extends BaseEntity {
    type: 'inbox';
    rawText: string;              // 원본 입력 텍스트
    parsed: ParsedInput;          // 자동 파싱 결과 (제안용)
    source: InboxSource;          // 입력 경로
    resolved: boolean;            // 분류 완료 여부
    resolvedAs?: EntityType;      // 확정된 타입
    resolvedEntityId?: string;    // 생성된 엔티티 ID
}

/** 사용자 설정 */
export interface UserPreference {
    id: 'user_preference';
    theme: 'dark' | 'light' | 'system';
    language: 'ko' | 'en';
    defaultView: 'home' | 'tasks' | 'calendar' | 'notes';
    notificationsEnabled: boolean;
    quickInputDefaultType: EntityType;
    weekStartsOn: 0 | 1;  // 0=Sun, 1=Mon
}

/** Union type for all items */
export type TodoMateItem = Task | CalendarEvent | Memo | Reminder | InboxItem;

/** Quick Input parsed result */
export interface ParsedInput {
    type: EntityType;
    title: string;
    date?: string;
    time?: string;
    priority?: Priority;
    confidence: number;   // 0~1 파싱 신뢰도
    raw: string;
}
