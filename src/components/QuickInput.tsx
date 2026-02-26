import { useState, useCallback, useRef, useEffect } from 'react';
import { parseNaturalInput } from '@/utils';
import { useTaskStore, useEventStore, useMemoStore, useInboxStore } from '@/stores';
import { useTranslation } from '@/hooks';
import type { ParsedInput, EntityType, Priority } from '@/types';
import type { TranslationKey } from '@/hooks';

/* ── Type label config ─────────────────────── */
const TYPE_LABEL_KEYS: Record<EntityType, { labelKey: TranslationKey; emoji: string; color: string }> = {
    task: { labelKey: 'quick.type.task', emoji: '✅', color: 'text-emerald-400' },
    event: { labelKey: 'quick.type.event', emoji: '📅', color: 'text-blue-400' },
    memo: { labelKey: 'quick.type.memo', emoji: '📝', color: 'text-amber-400' },
    reminder: { labelKey: 'quick.type.reminder', emoji: '🔔', color: 'text-purple-400' },
};

/* ── Helpers ───────────────────────────────── */
function formatDate(d: Date) {
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
function getEndOfWeek(): string {
    const d = new Date();
    const day = d.getDay();
    d.setDate(d.getDate() + (7 - day));
    return formatDate(d);
}

/* ── SpeechRecognition type ────────────────── */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type SpeechRecognitionInstance = any;
function getSpeechRecognition(): SpeechRecognitionInstance | null {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const w = window as any;
    const SR = w.SpeechRecognition ?? w.webkitSpeechRecognition;
    if (!SR) return null;
    return new SR();
}

/* ── Component ─────────────────────────────── */
export function QuickInput() {
    const [value, setValue] = useState('');
    const [parsed, setParsed] = useState<ParsedInput | null>(null);
    const [showResult, setShowResult] = useState(false);
    const [showPopover, setShowPopover] = useState(false);
    const [isListening, setIsListening] = useState(false);
    const [chipOverrides, setChipOverrides] = useState<{ date?: string; time?: string; priority?: Priority }>({});
    const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);
    const { t, language } = useTranslation();

    const addTask = useTaskStore((s) => s.addTask);
    const addEvent = useEventStore((s) => s.addEvent);
    const addMemo = useMemoStore((s) => s.addMemo);
    const addInboxItem = useInboxStore((s) => s.addItem);

    /* ── Merge parsed + chip overrides ────────── */
    const mergedParsed = parsed ? {
        ...parsed,
        date: chipOverrides.date ?? parsed.date,
        time: chipOverrides.time ?? parsed.time,
        priority: chipOverrides.priority ?? parsed.priority,
    } : null;

    /* ── Text change → parse ─────────────────── */
    const handleChange = useCallback((text: string) => {
        setValue(text);
        if (text.trim().length > 0) {
            setParsed(parseNaturalInput(text));
        } else {
            setParsed(null);
        }
        setChipOverrides({});
        setShowPopover(false);
    }, []);

    /* ── Submit ───────────────────────────────── */
    const handleSubmit = useCallback(async () => {
        if (!mergedParsed || !mergedParsed.title.trim()) return;

        switch (mergedParsed.type) {
            case 'task':
                await addTask({
                    title: mergedParsed.title,
                    dueDate: mergedParsed.date,
                    dueTime: mergedParsed.time,
                    priority: mergedParsed.priority,
                });
                break;
            case 'event':
                await addEvent({
                    title: mergedParsed.title,
                    startDate: mergedParsed.date ?? new Date().toISOString().split('T')[0],
                    startTime: mergedParsed.time,
                });
                break;
            case 'memo':
            case 'reminder':
            default:
                await addMemo({ title: mergedParsed.title, content: mergedParsed.raw });
                break;
        }

        setValue('');
        setParsed(null);
        setChipOverrides({});
        setShowPopover(false);
        setShowResult(true);
        setTimeout(() => setShowResult(false), 2000);
    }, [mergedParsed, addTask, addEvent, addMemo]);

    const handleKeyDown = (e: React.KeyboardEvent) => {
        if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); handleSubmit(); }
    };

    /* ── Voice Input ──────────────────────────── */
    const speechSupported = typeof window !== 'undefined' && !!getSpeechRecognition();

    const startListening = useCallback(() => {
        const recognition = getSpeechRecognition();
        if (!recognition) { alert(t('voice.notSupported')); return; }

        recognition.lang = language === 'ko' ? 'ko-KR' : 'en-US';
        recognition.continuous = false;
        recognition.interimResults = true;

        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        recognition.onresult = (event: any) => {
            let interimTranscript = '';
            let finalTranscript = '';
            for (let i = event.resultIndex; i < event.results.length; i++) {
                const transcript = event.results[i][0].transcript;
                if (event.results[i].isFinal) finalTranscript += transcript;
                else interimTranscript += transcript;
            }
            const text = finalTranscript || interimTranscript;
            setValue(text);
            if (text.trim()) setParsed(parseNaturalInput(text));
        };

        recognition.onend = () => { setIsListening(false); recognitionRef.current = null; };
        recognition.onerror = () => { setIsListening(false); recognitionRef.current = null; };

        recognitionRef.current = recognition;
        recognition.start();
        setIsListening(true);
    }, [language, t]);

    const stopListening = useCallback(() => {
        recognitionRef.current?.stop();
        setIsListening(false);
    }, []);

    // Cleanup on unmount
    useEffect(() => {
        return () => { recognitionRef.current?.stop(); };
    }, []);

    /* ── Chip handlers ────────────────────────── */
    const setChipDate = (d: string) => setChipOverrides((p) => ({ ...p, date: p.date === d ? undefined : d }));
    const setChipTime = (t: string) => setChipOverrides((p) => ({ ...p, time: p.time === t ? undefined : t }));
    const setChipPriority = (pr: Priority) => setChipOverrides((p) => ({ ...p, priority: p.priority === pr ? undefined : pr }));

    const today = formatDate(new Date());
    const tomorrow = (() => { const d = new Date(); d.setDate(d.getDate() + 1); return formatDate(d); })();
    const endOfWeek = getEndOfWeek();
    const effectiveDate = chipOverrides.date ?? mergedParsed?.date;
    const effectiveTime = chipOverrides.time ?? mergedParsed?.time;
    const effectivePriority = chipOverrides.priority ?? mergedParsed?.priority;

    const typeInfo = mergedParsed ? TYPE_LABEL_KEYS[mergedParsed.type] : null;

    return (
        <div className="relative">
            <div className="glass rounded-2xl p-1 transition-all duration-300 focus-within:ring-2 focus-within:ring-primary-500/40">
                {/* ── Input row ───────────────────── */}
                <div className="flex items-center gap-2 px-3">
                    <span className="text-xl">⚡</span>
                    <input
                        type="text"
                        value={value}
                        onChange={(e) => handleChange(e.target.value)}
                        onKeyDown={handleKeyDown}
                        placeholder={t('quick.placeholder')}
                        className="flex-1 bg-transparent py-3.5 text-surface-100 placeholder-surface-500 outline-none text-[15px]"
                        id="quick-input"
                    />
                    {/* Mic button */}
                    {speechSupported && (
                        <button
                            onClick={isListening ? stopListening : startListening}
                            className={`shrink-0 flex items-center justify-center h-9 w-9 rounded-xl transition-all active:scale-90 ${isListening
                                ? 'bg-danger/20 text-danger animate-pulse'
                                : 'bg-surface-800/60 text-surface-400 hover:text-surface-200'
                                }`}
                            aria-label={t('voice.micLabel')}
                            id="voice-btn"
                        >
                            🎤
                        </button>
                    )}
                    {value && (
                        <>
                            <button
                                onClick={() => {
                                    if (value.trim()) {
                                        addInboxItem(value.trim());
                                        setValue('');
                                        setParsed(null);
                                        setChipOverrides({});
                                        setShowPopover(false);
                                        setShowResult(true);
                                        setTimeout(() => setShowResult(false), 2000);
                                    }
                                }}
                                className="shrink-0 rounded-xl bg-surface-700/60 px-3 py-2 text-sm font-medium text-surface-300 transition-all hover:bg-surface-600/60 active:scale-95"
                                title={t('inbox.sendToInbox' as never)}
                                id="inbox-btn"
                            >
                                📥
                            </button>
                            <button
                                onClick={handleSubmit}
                                className="shrink-0 rounded-xl bg-primary-600 px-4 py-2 text-sm font-medium text-white transition-all hover:bg-primary-500 active:scale-95"
                                id="quick-submit"
                            >
                                {t('common.add')}
                            </button>
                        </>
                    )}
                </div>

                {/* ── Listening indicator ─────────── */}
                {isListening && (
                    <div className="px-4 py-1.5 text-xs text-danger flex items-center gap-2 animate-fade-in">
                        <span className="h-2 w-2 rounded-full bg-danger animate-pulse" />
                        {t('voice.listening')}
                    </div>
                )}

                {/* ── Chips row ───────────────────── */}
                <div className="flex items-center gap-1.5 px-3 py-2 overflow-x-auto no-scrollbar">
                    {/* Date chips */}
                    <Chip active={effectiveDate === today} onClick={() => setChipDate(today)}>{t('chip.today')}</Chip>
                    <Chip active={effectiveDate === tomorrow} onClick={() => setChipDate(tomorrow)}>{t('chip.tomorrow')}</Chip>
                    <Chip active={effectiveDate === endOfWeek} onClick={() => setChipDate(endOfWeek)}>{t('chip.thisWeek')}</Chip>
                    <span className="h-4 w-px bg-surface-700 shrink-0 mx-0.5" />
                    {/* Time chips */}
                    <Chip active={effectiveTime === '09:00'} onClick={() => setChipTime('09:00')}>{t('chip.morning')}</Chip>
                    <Chip active={effectiveTime === '14:00'} onClick={() => setChipTime('14:00')}>{t('chip.afternoon')}</Chip>
                    <span className="h-4 w-px bg-surface-700 shrink-0 mx-0.5" />
                    {/* Priority chips */}
                    <Chip active={effectivePriority === 'high'} onClick={() => setChipPriority('high')} color="text-danger">{t('chip.highPriority')}</Chip>
                    <Chip active={effectivePriority === 'medium'} onClick={() => setChipPriority('medium')} color="text-warning">{t('chip.mediumPriority')}</Chip>
                    <Chip active={effectivePriority === 'low'} onClick={() => setChipPriority('low')} color="text-surface-400">{t('chip.lowPriority')}</Chip>
                </div>

                {/* ── Parsed preview ──────────────── */}
                {mergedParsed && value && typeInfo && (
                    <div
                        className="flex items-center gap-2 border-t border-surface-700/50 px-4 py-2 text-sm animate-fade-in cursor-pointer hover:bg-surface-800/30 transition-colors"
                        onClick={() => setShowPopover(!showPopover)}
                        title={t('popover.editParsed')}
                    >
                        <span className={typeInfo.color}>
                            {typeInfo.emoji} {t(typeInfo.labelKey)}
                        </span>
                        <span className="text-surface-400">·</span>
                        <span className="text-surface-300 truncate">{mergedParsed.title}</span>
                        {mergedParsed.date && (
                            <>
                                <span className="text-surface-400">·</span>
                                <span className="text-info">{mergedParsed.date}</span>
                            </>
                        )}
                        {mergedParsed.time && (
                            <span className="text-info">{mergedParsed.time}</span>
                        )}
                        {mergedParsed.priority && mergedParsed.priority !== 'medium' && (
                            <>
                                <span className="text-surface-400">·</span>
                                <span className={mergedParsed.priority === 'high' ? 'text-danger' : 'text-surface-400'}>
                                    {t(mergedParsed.priority === 'high' ? 'quick.priority.high' : 'quick.priority.low')}
                                </span>
                            </>
                        )}
                        {/* Low confidence indicator */}
                        {mergedParsed.confidence < 0.6 && (
                            <span className="ml-auto text-xs text-warning shrink-0">✏️</span>
                        )}
                    </div>
                )}

                {/* ── Edit popover ────────────────── */}
                {showPopover && mergedParsed && (
                    <div className="border-t border-surface-700/50 px-4 py-3 space-y-2 animate-scale-in">
                        <p className="text-xs font-semibold text-surface-400 mb-1">{t('popover.editParsed')}</p>
                        <div className="flex gap-2">
                            <div className="flex-1">
                                <label className="text-[10px] text-surface-500 mb-0.5 block">{t('popover.date')}</label>
                                <input
                                    type="date"
                                    value={chipOverrides.date ?? mergedParsed.date ?? ''}
                                    onChange={(e) => setChipOverrides((p) => ({ ...p, date: e.target.value || undefined }))}
                                    className="w-full rounded-lg bg-surface-800/60 px-3 py-1.5 text-sm text-surface-200 outline-none"
                                    id="popover-date"
                                />
                            </div>
                            <div className="flex-1">
                                <label className="text-[10px] text-surface-500 mb-0.5 block">{t('popover.time')}</label>
                                <input
                                    type="time"
                                    value={chipOverrides.time ?? mergedParsed.time ?? ''}
                                    onChange={(e) => setChipOverrides((p) => ({ ...p, time: e.target.value || undefined }))}
                                    className="w-full rounded-lg bg-surface-800/60 px-3 py-1.5 text-sm text-surface-200 outline-none"
                                    id="popover-time"
                                />
                            </div>
                        </div>
                        <button
                            onClick={() => setShowPopover(false)}
                            className="w-full rounded-lg bg-primary-600/20 text-primary-400 py-1.5 text-xs font-medium transition-all hover:bg-primary-600/30"
                        >
                            {t('popover.apply')}
                        </button>
                    </div>
                )}
            </div>

            {/* ── Success toast ───────────────────── */}
            {showResult && (
                <div className="absolute -bottom-12 left-1/2 -translate-x-1/2 rounded-full bg-success/20 px-4 py-1.5 text-sm text-success animate-scale-in whitespace-nowrap">
                    {t('common.added')}
                </div>
            )}
        </div>
    );
}

/* ── Chip sub-component ───────────────────── */
function Chip({
    active,
    onClick,
    color,
    children,
}: {
    active: boolean;
    onClick: () => void;
    color?: string;
    children: React.ReactNode;
}) {
    return (
        <button
            onClick={onClick}
            className={`shrink-0 rounded-full px-3 py-1 text-xs font-medium transition-all active:scale-95 ${active
                ? 'bg-primary-600 text-white'
                : `bg-surface-800/60 ${color ?? 'text-surface-400'} hover:bg-surface-700/60`
                }`}
        >
            {children}
        </button>
    );
}
