import type { ParsedInput, EntityType, Priority } from '@/types';

/**
 * 자연어 입력을 파싱하여 Task/Event/Memo로 분류합니다.
 * 신뢰도가 낮으면 Memo로 fallback 합니다.
 *
 * 지원 패턴:
 * - 날짜: 내일, 모레, 오늘, 다음주, MM/DD, MM월 DD일
 * - 시간: N시, N시 M분, 오전/오후 N시, HH:MM
 * - 우선순위: 중요, 긴급, 높음 → high / 낮음 → low
 * - 이벤트 키워드: 회의, 미팅, 약속, 점심, 저녁, 생일
 */
export function parseNaturalInput(raw: string): ParsedInput {
    const trimmed = raw.trim();
    if (!trimmed) {
        return { type: 'memo', title: '', confidence: 0, raw };
    }

    let title = trimmed;
    let date: string | undefined;
    let time: string | undefined;
    let priority: Priority | undefined;
    let type: EntityType = 'memo';
    let confidence = 0.3;

    // ── Date parsing ────────────────────────────
    const today = new Date();

    // "오늘"
    if (/오늘/.test(title)) {
        date = formatDate(today);
        title = title.replace(/오늘\s*/g, '');
        confidence += 0.2;
    }
    // "내일"
    else if (/내일/.test(title)) {
        const d = new Date(today);
        d.setDate(d.getDate() + 1);
        date = formatDate(d);
        title = title.replace(/내일\s*/g, '');
        confidence += 0.2;
    }
    // "모레"
    else if (/모레/.test(title)) {
        const d = new Date(today);
        d.setDate(d.getDate() + 2);
        date = formatDate(d);
        title = title.replace(/모레\s*/g, '');
        confidence += 0.2;
    }
    // "다음주" / "다음 주"
    else if (/다음\s?주/.test(title)) {
        const d = new Date(today);
        d.setDate(d.getDate() + 7);
        date = formatDate(d);
        title = title.replace(/다음\s?주\s*/g, '');
        confidence += 0.15;
    }
    // "N월 D일" or "N/D"
    else {
        const monthDayMatch = title.match(/(\d{1,2})월\s*(\d{1,2})일/);
        if (monthDayMatch) {
            const m = parseInt(monthDayMatch[1], 10);
            const d = parseInt(monthDayMatch[2], 10);
            const year = today.getFullYear();
            date = `${year}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
            title = title.replace(/\d{1,2}월\s*\d{1,2}일\s*/g, '');
            confidence += 0.2;
        } else {
            const slashMatch = title.match(/(\d{1,2})\/(\d{1,2})/);
            if (slashMatch) {
                const m = parseInt(slashMatch[1], 10);
                const d = parseInt(slashMatch[2], 10);
                const year = today.getFullYear();
                date = `${year}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
                title = title.replace(/\d{1,2}\/\d{1,2}\s*/g, '');
                confidence += 0.2;
            }
        }
    }

    // ── Time parsing ────────────────────────────
    // "오후 3시 30분" / "오전 10시" / "3시" / "15:30"
    const timePatterns = [
        {
            regex: /(오전|오후)\s*(\d{1,2})시\s*(\d{1,2})분/, handler: (m: RegExpMatchArray) => {
                let h = parseInt(m[2], 10);
                if (m[1] === '오후' && h < 12) h += 12;
                if (m[1] === '오전' && h === 12) h = 0;
                return `${String(h).padStart(2, '0')}:${String(parseInt(m[3], 10)).padStart(2, '0')}`;
            }
        },
        {
            regex: /(오전|오후)\s*(\d{1,2})시/, handler: (m: RegExpMatchArray) => {
                let h = parseInt(m[2], 10);
                if (m[1] === '오후' && h < 12) h += 12;
                if (m[1] === '오전' && h === 12) h = 0;
                return `${String(h).padStart(2, '0')}:00`;
            }
        },
        {
            regex: /(\d{1,2})시\s*(\d{1,2})분/, handler: (m: RegExpMatchArray) => {
                return `${String(parseInt(m[1], 10)).padStart(2, '0')}:${String(parseInt(m[2], 10)).padStart(2, '0')}`;
            }
        },
        {
            regex: /(\d{1,2})시/, handler: (m: RegExpMatchArray) => {
                return `${String(parseInt(m[1], 10)).padStart(2, '0')}:00`;
            }
        },
        {
            regex: /(\d{1,2}):(\d{2})/, handler: (m: RegExpMatchArray) => {
                return `${String(parseInt(m[1], 10)).padStart(2, '0')}:${m[2]}`;
            }
        },
    ];

    for (const { regex, handler } of timePatterns) {
        const match = title.match(regex);
        if (match) {
            time = handler(match);
            title = title.replace(regex, '').trim();
            confidence += 0.15;
            break;
        }
    }

    // ── Priority parsing ────────────────────────
    if (/긴급|중요|높음|!{2,}/.test(title)) {
        priority = 'high';
        title = title.replace(/긴급|중요|높음|!{2,}/g, '').trim();
        confidence += 0.1;
    } else if (/낮음|나중에/.test(title)) {
        priority = 'low';
        title = title.replace(/낮음|나중에/g, '').trim();
        confidence += 0.05;
    }

    // ── Type classification ─────────────────────
    const eventKeywords = /회의|미팅|약속|점심|저녁|생일|파티|모임|면접|상담|진료|방문/;
    const taskKeywords = /하기|해야|처리|완료|제출|보내|사기|만들기|준비|확인|신청|등록|결제|청소|세탁|운동/;
    const reminderKeywords = /알림|리마인더|잊지|까먹/;

    if (eventKeywords.test(trimmed)) {
        type = 'event';
        confidence += 0.2;
        if (!date) {
            date = formatDate(today);
        }
    } else if (reminderKeywords.test(trimmed)) {
        type = 'reminder';
        confidence += 0.15;
    } else if (taskKeywords.test(trimmed) || date || priority) {
        type = 'task';
        confidence += 0.15;
    }
    // else stays 'memo' (fallback)

    // Clean up extra whitespace
    title = title.replace(/\s+/g, ' ').trim();

    // If title became empty after parsing, use original
    if (!title) {
        title = trimmed;
    }

    return {
        type,
        title,
        date,
        time,
        priority,
        confidence: Math.min(confidence, 1),
        raw,
    };
}

function formatDate(d: Date): string {
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
