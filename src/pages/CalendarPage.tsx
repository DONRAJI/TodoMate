import { useEffect, useMemo, useState } from 'react';
import { useEventStore } from '@/stores';
import { useTranslation } from '@/hooks';
import type { CalendarEvent, RepeatRule } from '@/types';

const DAYS_KO = ['일', '월', '화', '수', '목', '금', '토'];
const DAYS_EN = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTHS_KO = ['1월', '2월', '3월', '4월', '5월', '6월', '7월', '8월', '9월', '10월', '11월', '12월'];
const MONTHS_EN = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export function CalendarPage() {
    const { events, loadEvents, addEvent, deleteEvent, selectedDate, setSelectedDate } = useEventStore();
    const [showForm, setShowForm] = useState(false);
    const [newTitle, setNewTitle] = useState('');
    const [newTime, setNewTime] = useState('');
    const [newRepeat, setNewRepeat] = useState<RepeatRule>('none');
    const { t, language } = useTranslation();

    const DAYS = language === 'en' ? DAYS_EN : DAYS_KO;
    const MONTHS = language === 'en' ? MONTHS_EN : MONTHS_KO;

    useEffect(() => { loadEvents(); }, [loadEvents]);

    const currentDate = useMemo(() => new Date(selectedDate + 'T00:00:00'), [selectedDate]);
    const year = currentDate.getFullYear();
    const month = currentDate.getMonth();

    const calendarDays = useMemo(() => {
        const firstDay = new Date(year, month, 1).getDay();
        const daysInMonth = new Date(year, month + 1, 0).getDate();
        const days: (number | null)[] = [];
        for (let i = 0; i < firstDay; i++) days.push(null);
        for (let d = 1; d <= daysInMonth; d++) days.push(d);
        return days;
    }, [year, month]);

    /* ── Expand repeating events into virtual instances for this month ── */
    const expandedEvents = useMemo(() => {
        const monthStart = `${year}-${String(month + 1).padStart(2, '0')}-01`;
        const daysInMonth = new Date(year, month + 1, 0).getDate();
        const monthEnd = `${year}-${String(month + 1).padStart(2, '0')}-${String(daysInMonth).padStart(2, '0')}`;
        const result: CalendarEvent[] = [];

        for (const event of events) {
            if (event.repeat === 'none') {
                // Only include if in this month
                if (event.startDate >= monthStart && event.startDate <= monthEnd) {
                    result.push(event);
                }
                continue;
            }
            // Expand repeating events
            const start = new Date(event.startDate + 'T00:00:00');
            const mStart = new Date(monthStart + 'T00:00:00');
            const mEnd = new Date(monthEnd + 'T00:00:00');
            const cursor = new Date(Math.max(start.getTime(), mStart.getTime()));

            // Align cursor to the repeat pattern
            if (event.repeat === 'weekly') {
                const startDay = start.getDay();
                while (cursor.getDay() !== startDay) cursor.setDate(cursor.getDate() + 1);
            }

            while (cursor <= mEnd) {
                const dateStr = `${cursor.getFullYear()}-${String(cursor.getMonth() + 1).padStart(2, '0')}-${String(cursor.getDate()).padStart(2, '0')}`;
                result.push({ ...event, startDate: dateStr, id: `${event.id}-${dateStr}` });
                if (event.repeat === 'daily') cursor.setDate(cursor.getDate() + 1);
                else if (event.repeat === 'weekly') cursor.setDate(cursor.getDate() + 7);
                else break;
            }
        }
        return result;
    }, [events, year, month]);

    const dayEvents = useMemo(
        () => expandedEvents.filter((e) => e.startDate === selectedDate),
        [expandedEvents, selectedDate]
    );

    const eventCountMap = useMemo(() => {
        const map: Record<string, number> = {};
        expandedEvents.forEach((e) => {
            map[e.startDate] = (map[e.startDate] || 0) + 1;
        });
        return map;
    }, [expandedEvents]);

    const goMonth = (offset: number) => {
        const d = new Date(year, month + offset, 1);
        setSelectedDate(formatDate(d));
    };

    const handleAdd = async () => {
        if (!newTitle.trim()) return;
        await addEvent({
            title: newTitle.trim(),
            startDate: selectedDate,
            startTime: newTime || undefined,
            repeat: newRepeat,
        });
        setNewTitle('');
        setNewTime('');
        setNewRepeat('none');
        setShowForm(false);
    };

    const todayStr = formatDate(new Date());

    return (
        <div className="mx-auto max-w-lg px-4 pt-8" id="calendar-page">
            {/* Header */}
            <div className="mb-6 flex items-center justify-between">
                <h1 className="text-2xl font-bold text-surface-100">{t('calendar.title')}</h1>
                <button
                    onClick={() => setShowForm(!showForm)}
                    className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary-600 text-white text-xl transition-all hover:bg-primary-500 active:scale-90"
                    id="add-event-btn"
                >
                    {showForm ? '×' : '+'}
                </button>
            </div>

            {/* Add event form */}
            {showForm && (
                <div className="glass rounded-2xl p-4 mb-6 animate-scale-in space-y-3">
                    <input
                        type="text"
                        value={newTitle}
                        onChange={(e) => setNewTitle(e.target.value)}
                        onKeyDown={(e) => e.key === 'Enter' && handleAdd()}
                        placeholder={t('calendar.eventPlaceholder')}
                        className="w-full rounded-xl bg-surface-800/60 px-4 py-3 text-surface-100 placeholder-surface-500 outline-none focus:ring-2 focus:ring-primary-500/40"
                        autoFocus
                        id="event-title-input"
                    />
                    <div className="flex gap-2">
                        <input
                            type="time"
                            value={newTime}
                            onChange={(e) => setNewTime(e.target.value)}
                            className="flex-1 rounded-xl bg-surface-800/60 px-3 py-2 text-sm text-surface-300 outline-none"
                            id="event-time-input"
                        />
                        <select
                            value={newRepeat}
                            onChange={(e) => setNewRepeat(e.target.value as RepeatRule)}
                            className="rounded-xl bg-surface-800/60 px-3 py-2 text-sm text-surface-300 outline-none"
                            id="event-repeat-select"
                        >
                            <option value="none">{t('repeat.none')}</option>
                            <option value="daily">{t('repeat.daily')}</option>
                            <option value="weekly">{t('repeat.weekly')}</option>
                        </select>
                    </div>
                    <button
                        onClick={handleAdd}
                        className="w-full rounded-xl bg-primary-600 py-2.5 text-sm font-medium text-white transition-all hover:bg-primary-500"
                        id="event-submit"
                    >
                        {t('calendar.addEvent')}
                    </button>
                </div>
            )}

            {/* Month navigation */}
            <div className="glass rounded-2xl p-4 mb-4">
                <div className="flex items-center justify-between mb-4">
                    <button onClick={() => goMonth(-1)} className="text-surface-400 hover:text-surface-100 px-2 py-1 text-lg">‹</button>
                    <h2 className="text-lg font-semibold text-surface-100">
                        {language === 'en' ? `${MONTHS[month]} ${year}` : `${year}년 ${MONTHS[month]}`}
                    </h2>
                    <button onClick={() => goMonth(1)} className="text-surface-400 hover:text-surface-100 px-2 py-1 text-lg">›</button>
                </div>

                {/* Day headers */}
                <div className="grid grid-cols-7 mb-2">
                    {DAYS.map((d, i) => (
                        <div key={d} className={`text-center text-xs font-medium py-1 ${i === 0 ? 'text-danger' : i === 6 ? 'text-blue-400' : 'text-surface-500'}`}>
                            {d}
                        </div>
                    ))}
                </div>

                {/* Calendar cells */}
                <div className="grid grid-cols-7 gap-y-1">
                    {calendarDays.map((day, idx) => {
                        if (day === null) return <div key={`empty-${idx}`} />;
                        const dateStr = `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
                        const isToday = dateStr === todayStr;
                        const isSelected = dateStr === selectedDate;
                        const hasEvents = (eventCountMap[dateStr] ?? 0) > 0;

                        return (
                            <button
                                key={dateStr}
                                onClick={() => setSelectedDate(dateStr)}
                                className={`relative flex flex-col items-center rounded-lg py-1.5 text-sm transition-all ${isSelected
                                    ? 'bg-primary-600 text-white font-semibold'
                                    : isToday
                                        ? 'bg-primary-600/20 text-primary-300 font-medium'
                                        : 'text-surface-300 hover:bg-surface-800/60'
                                    }`}
                            >
                                {day}
                                {hasEvents && (
                                    <span className={`absolute bottom-0.5 h-1 w-1 rounded-full ${isSelected ? 'bg-white' : 'bg-primary-400'}`} />
                                )}
                            </button>
                        );
                    })}
                </div>
            </div>

            {/* Selected day events */}
            <section>
                <h3 className="mb-3 text-sm font-semibold text-surface-400">
                    {selectedDate} {t('calendar.dayEvents')} ({dayEvents.length})
                </h3>
                {dayEvents.length === 0 ? (
                    <div className="glass rounded-xl p-6 text-center text-surface-500">
                        <p>{t('calendar.noEvents')}</p>
                    </div>
                ) : (
                    <div className="space-y-2">
                        {dayEvents
                            .sort((a, b) => (a.startTime ?? '').localeCompare(b.startTime ?? ''))
                            .map((event) => (
                                <EventCard key={event.id} event={event} onDelete={deleteEvent} />
                            ))}
                    </div>
                )}
            </section>
        </div>
    );
}

function EventCard({ event, onDelete }: { event: CalendarEvent; onDelete: (id: string) => void }) {
    return (
        <div className="glass rounded-xl px-4 py-3 flex items-center gap-3 group">
            <div
                className="w-1 h-10 rounded-full shrink-0"
                style={{ backgroundColor: event.color ?? '#6366f1' }}
            />
            <div className="flex-1 min-w-0">
                <p className="text-[15px] font-medium text-surface-100">
                    {event.repeat !== 'none' && <span className="mr-1 text-xs">🔁</span>}
                    {event.title}
                </p>
                <div className="flex items-center gap-2 mt-0.5">
                    {event.startTime && <span className="text-xs text-info">⏰ {event.startTime}</span>}
                    {event.endTime && <span className="text-xs text-surface-400">~ {event.endTime}</span>}
                    {event.location && <span className="text-xs text-surface-400">📍 {event.location}</span>}
                </div>
            </div>
            <button
                onClick={() => onDelete(event.id)}
                className="shrink-0 text-surface-600 hover:text-danger transition-colors opacity-0 group-hover:opacity-100"
            >
                🗑
            </button>
        </div>
    );
}

function formatDate(d: Date): string {
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
