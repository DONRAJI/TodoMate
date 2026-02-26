import { useCallback } from 'react';
import { usePreferenceStore } from '@/stores';

// ── 번역 사전 ────────────────────────────────
const translations = {
    ko: {
        // 공통
        'app.name': 'TodoMate',
        'app.subtitle': '개인 비서 · 할일 · 캘린더 · 메모',
        'common.add': '추가',
        'common.cancel': '취소',
        'common.delete': '삭제',
        'common.save': '저장하기',
        'common.edit': '수정하기',
        'common.search': '검색...',
        'common.seeAll': '모두 보기 →',
        'common.added': '✓ 추가되었습니다',
        'common.noData': '데이터가 없어요',

        // 홈
        'home.greeting.dawn': '좋은 새벽이에요 🌙',
        'home.greeting.morning': '좋은 아침이에요 ☀️',
        'home.greeting.afternoon': '좋은 오후예요 🌤️',
        'home.greeting.evening': '좋은 저녁이에요 🌆',
        'home.stats.completed': '개 완료',
        'home.stats.remaining': '개 남음',
        'home.tasks.title': '⚡ 할일',
        'home.tasks.empty': '할일이 없어요! 위에서 추가해보세요.',
        'home.events.title': '📅 오늘 일정',
        'home.events.calendar': '캘린더 →',
        'home.memos.title': '📝 최근 메모',
        'home.stats.tasks': '할일',
        'home.stats.todayEvents': '오늘 일정',
        'home.stats.memos': '메모',

        // 빠른 입력
        'quick.placeholder': '빠른 입력… 예: 내일 오후 3시 회의',
        'quick.type.task': '할일',
        'quick.type.event': '일정',
        'quick.type.memo': '메모',
        'quick.type.reminder': '알림',
        'quick.priority.high': '🔴 높음',
        'quick.priority.low': '🔵 낮음',

        // 할일
        'tasks.title': '✅ 할일',
        'tasks.remaining': '개 남음',
        'tasks.empty': '아직 할일이 없어요',
        'tasks.titlePlaceholder': '할일 제목',
        'tasks.addBtn': '추가하기',
        'tasks.tab.all': '전체',
        'tasks.tab.todo': '할일',
        'tasks.tab.inProgress': '진행중',
        'tasks.tab.done': '완료',
        'tasks.priority.low': '낮음',
        'tasks.priority.medium': '보통',
        'tasks.priority.high': '높음',
        'tasks.toggleLabel': '완료 토글',

        // 캘린더
        'calendar.title': '📅 캘린더',
        'calendar.eventPlaceholder': '일정 제목',
        'calendar.addEvent': '일정 추가',
        'calendar.dayEvents': '일정',
        'calendar.noEvents': '이 날에는 일정이 없어요',

        // 메모
        'notes.title': '📝 메모',
        'notes.searchPlaceholder': '메모 검색...',
        'notes.titlePlaceholder': '메모 제목',
        'notes.contentPlaceholder': '내용을 입력하세요...',
        'notes.empty': '아직 메모가 없어요',
        'notes.noResult': '검색 결과가 없어요',
        'notes.noContent': '(내용 없음)',
        'notes.pinLabel': '고정',
        'notes.unpinLabel': '고정 해제',

        // 설정
        'settings.title': '⚙️ 설정',
        'settings.theme': '🎨 테마',
        'settings.theme.dark': '🌙 다크',
        'settings.theme.light': '☀️ 라이트',
        'settings.theme.system': '🖥️ 시스템',
        'settings.language': '🌐 언어',
        'settings.notifications': '🔔 알림',
        'settings.notifications.label': '웹 알림 허용',
        'settings.weekStart': '📅 주 시작일',
        'settings.weekStart.sun': '일요일',
        'settings.weekStart.mon': '월요일',
        'settings.quickDefault': '⚡ 빠른 입력 기본 유형',
        'settings.quickDefault.task': '✅ 할일',
        'settings.quickDefault.event': '📅 일정',
        'settings.quickDefault.memo': '📝 메모',
        'settings.pwa': '📱 앱 설치',
        'settings.pwa.desc': '홈 화면에 추가하면 앱처럼 사용할 수 있어요.',
        'settings.pwa.galaxy': 'Galaxy: Chrome 메뉴(⋮) → 홈 화면에 추가',
        'settings.pwa.samsung': 'Samsung Internet: 메뉴 → 현재 페이지 추가 → 홈 화면',
        'settings.pwa.ios': 'iOS Safari: 공유 버튼 → 홈 화면에 추가',
        'settings.data': '💾 데이터',
        'settings.data.desc': '모든 데이터는 이 기기의 브라우저에 저장됩니다. 서버 동기화는 v2에서 지원 예정입니다.',
        'settings.data.reset': '⚠️ 모든 데이터 초기화',
        'settings.data.confirm': '모든 데이터를 삭제하시겠습니까? 이 작업은 되돌릴 수 없습니다.',

        // 칩 입력
        'chip.today': '오늘',
        'chip.tomorrow': '내일',
        'chip.thisWeek': '이번 주',
        'chip.morning': '오전',
        'chip.afternoon': '오후',
        'chip.highPriority': '🔴 높음',
        'chip.mediumPriority': '🟡 보통',
        'chip.lowPriority': '🔵 낮음',

        // 음성 입력
        'voice.listening': '듣고 있어요...',
        'voice.notSupported': '이 브라우저에서는 음성 입력을 지원하지 않습니다.',
        'voice.micLabel': '음성 입력',

        // 수정 팝오버
        'popover.editParsed': '결과 수정',
        'popover.date': '날짜',
        'popover.time': '시간',
        'popover.apply': '적용',

        // 반복
        'repeat.none': '반복 없음',
        'repeat.daily': '매일',
        'repeat.weekly': '매주',

        // 브리핑
        'briefing.title': '📋 오늘 브리핑',
        'briefing.overdue': '⚠️ 미뤄진 할일',
        'briefing.upcoming': '🔜 다가오는 일정',
        'briefing.todayTasks': '오늘 할일',
        'briefing.noOverdue': '미뤄진 항목이 없어요 👍',

        // 인증
        'auth.google': 'Google로 로그인',
        'auth.guest': '로그인 없이 사용하기',
        'auth.loading': '로그인 중...',
        'auth.or': '또는',
        'auth.error': '로그인에 실패했습니다. 다시 시도해주세요.',
        'auth.footer': '로그인하면 기기 간 동기화를 사용할 수 있어요',
        'auth.logout': '로그아웃',
        'auth.loginPrompt': '로그인하면 데이터를 동기화할 수 있어요',

        // 네비게이션
        'nav.home': '홈',
        'nav.tasks': '할일',
        'nav.calendar': '캘린더',
        'nav.notes': '메모',
        'nav.settings': '설정',

        // 인박스
        'inbox.title': '📥 인박스',
        'inbox.empty': '미분류 항목이 없어요 🎉',
        'inbox.suggestion': '(으)로 추천',
        'inbox.sendToInbox': '인박스에 넣기',
        'inbox.badge': '미분류',
    },

    en: {
        // 공통
        'app.name': 'TodoMate',
        'app.subtitle': 'Personal Assistant · Tasks · Calendar · Notes',
        'common.add': 'Add',
        'common.cancel': 'Cancel',
        'common.delete': 'Delete',
        'common.save': 'Save',
        'common.edit': 'Edit',
        'common.search': 'Search...',
        'common.seeAll': 'See all →',
        'common.added': '✓ Added',
        'common.noData': 'No data yet',

        // 홈
        'home.greeting.dawn': 'Good night 🌙',
        'home.greeting.morning': 'Good morning ☀️',
        'home.greeting.afternoon': 'Good afternoon 🌤️',
        'home.greeting.evening': 'Good evening 🌆',
        'home.stats.completed': ' completed',
        'home.stats.remaining': ' remaining',
        'home.tasks.title': '⚡ Tasks',
        'home.tasks.empty': 'No tasks yet! Add one above.',
        'home.events.title': '📅 Today\'s Events',
        'home.events.calendar': 'Calendar →',
        'home.memos.title': '📝 Recent Notes',
        'home.stats.tasks': 'Tasks',
        'home.stats.todayEvents': 'Today',
        'home.stats.memos': 'Notes',

        // 빠른 입력
        'quick.placeholder': 'Quick input… e.g: Meeting tomorrow 3pm',
        'quick.type.task': 'Task',
        'quick.type.event': 'Event',
        'quick.type.memo': 'Note',
        'quick.type.reminder': 'Reminder',
        'quick.priority.high': '🔴 High',
        'quick.priority.low': '🔵 Low',

        // 할일
        'tasks.title': '✅ Tasks',
        'tasks.remaining': ' remaining',
        'tasks.empty': 'No tasks yet',
        'tasks.titlePlaceholder': 'Task title',
        'tasks.addBtn': 'Add',
        'tasks.tab.all': 'All',
        'tasks.tab.todo': 'To Do',
        'tasks.tab.inProgress': 'In Progress',
        'tasks.tab.done': 'Done',
        'tasks.priority.low': 'Low',
        'tasks.priority.medium': 'Medium',
        'tasks.priority.high': 'High',
        'tasks.toggleLabel': 'Toggle done',

        // 캘린더
        'calendar.title': '📅 Calendar',
        'calendar.eventPlaceholder': 'Event title',
        'calendar.addEvent': 'Add event',
        'calendar.dayEvents': 'events',
        'calendar.noEvents': 'No events on this day',

        // 메모
        'notes.title': '📝 Notes',
        'notes.searchPlaceholder': 'Search notes...',
        'notes.titlePlaceholder': 'Note title',
        'notes.contentPlaceholder': 'Write something...',
        'notes.empty': 'No notes yet',
        'notes.noResult': 'No search results',
        'notes.noContent': '(empty)',
        'notes.pinLabel': 'Pin',
        'notes.unpinLabel': 'Unpin',

        // 설정
        'settings.title': '⚙️ Settings',
        'settings.theme': '🎨 Theme',
        'settings.theme.dark': '🌙 Dark',
        'settings.theme.light': '☀️ Light',
        'settings.theme.system': '🖥️ System',
        'settings.language': '🌐 Language',
        'settings.notifications': '🔔 Notifications',
        'settings.notifications.label': 'Allow web notifications',
        'settings.weekStart': '📅 Week starts on',
        'settings.weekStart.sun': 'Sunday',
        'settings.weekStart.mon': 'Monday',
        'settings.quickDefault': '⚡ Quick input default',
        'settings.quickDefault.task': '✅ Task',
        'settings.quickDefault.event': '📅 Event',
        'settings.quickDefault.memo': '📝 Note',
        'settings.pwa': '📱 Install App',
        'settings.pwa.desc': 'Add to home screen to use like a native app.',
        'settings.pwa.galaxy': 'Galaxy: Chrome menu(⋮) → Add to Home screen',
        'settings.pwa.samsung': 'Samsung Internet: Menu → Add page → Home screen',
        'settings.pwa.ios': 'iOS Safari: Share → Add to Home Screen',
        'settings.data': '💾 Data',
        'settings.data.desc': 'All data is stored locally in this browser. Cloud sync coming in v2.',
        'settings.data.reset': '⚠️ Reset all data',
        'settings.data.confirm': 'Delete all data? This cannot be undone.',

        // 칩 입력
        'chip.today': 'Today',
        'chip.tomorrow': 'Tomorrow',
        'chip.thisWeek': 'This week',
        'chip.morning': 'AM',
        'chip.afternoon': 'PM',
        'chip.highPriority': '🔴 High',
        'chip.mediumPriority': '🟡 Medium',
        'chip.lowPriority': '🔵 Low',

        // 음성 입력
        'voice.listening': 'Listening...',
        'voice.notSupported': 'Voice input not supported in this browser.',
        'voice.micLabel': 'Voice input',

        // 수정 팝오버
        'popover.editParsed': 'Edit result',
        'popover.date': 'Date',
        'popover.time': 'Time',
        'popover.apply': 'Apply',

        // 반복
        'repeat.none': 'No repeat',
        'repeat.daily': 'Daily',
        'repeat.weekly': 'Weekly',

        // 브리핑
        'briefing.title': '📋 Today\'s Briefing',
        'briefing.overdue': '⚠️ Overdue tasks',
        'briefing.upcoming': '🔜 Upcoming events',
        'briefing.todayTasks': 'Today\'s tasks',
        'briefing.noOverdue': 'Nothing overdue 👍',

        // Auth
        'auth.google': 'Sign in with Google',
        'auth.guest': 'Continue without login',
        'auth.loading': 'Signing in...',
        'auth.or': 'or',
        'auth.error': 'Login failed. Please try again.',
        'auth.footer': 'Sign in to sync your data across devices',
        'auth.logout': 'Log out',
        'auth.loginPrompt': 'Sign in to sync your data',

        // Navigation
        'nav.home': 'Home',
        'nav.tasks': 'Tasks',
        'nav.calendar': 'Calendar',
        'nav.notes': 'Notes',
        'nav.settings': 'Settings',

        // Inbox
        'inbox.title': '📥 Inbox',
        'inbox.empty': 'No unprocessed items 🎉',
        'inbox.suggestion': ' suggested',
        'inbox.sendToInbox': 'Send to Inbox',
        'inbox.badge': 'unprocessed',
    },
} as const;

export type TranslationKey = keyof typeof translations.ko;
export type Language = keyof typeof translations;

/**
 * i18n 훅 — usePreferenceStore의 language에 따라 번역된 문자열을 반환합니다.
 */
export function useTranslation() {
    const language = usePreferenceStore((s) => s.preferences.language);

    const t = useCallback(
        (key: TranslationKey): string => {
            return translations[language]?.[key] ?? translations.ko[key] ?? key;
        },
        [language],
    );

    return { t, language };
}
