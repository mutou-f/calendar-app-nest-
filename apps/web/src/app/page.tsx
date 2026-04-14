'use client';

import { useEffect, useMemo, useState, useCallback } from 'react';
import {
  addDays, addMonths, addWeeks, endOfMonth, endOfWeek, format, isSameDay,
  isSameMonth, startOfDay, startOfMonth, startOfWeek, addHours,
} from 'date-fns';
import { api, type Calendar, type EventOccurrence } from '@/lib/api';
import EventDialog from '@/components/EventDialog';
import CalendarManager from '@/components/CalendarManager';

type View = 'month' | 'week' | 'day';

export default function Page() {
  const [view, setView] = useState<View>('month');
  const [cursor, setCursor] = useState<Date>(startOfDay(new Date()));
  const [calendars, setCalendars] = useState<Calendar[]>([]);
  const [activeCalendars, setActiveCalendars] = useState<Set<string>>(new Set());
  const [events, setEvents] = useState<EventOccurrence[]>([]);
  const [editing, setEditing] = useState<{ mode: 'create' | 'edit'; eventId?: string; start?: Date } | null>(null);
  const [showCalMgr, setShowCalMgr] = useState(false);

  const range = useMemo(() => {
    if (view === 'month') {
      const s = startOfWeek(startOfMonth(cursor), { weekStartsOn: 0 });
      const e = endOfWeek(endOfMonth(cursor), { weekStartsOn: 0 });
      return { start: s, end: e };
    }
    if (view === 'week') {
      const s = startOfWeek(cursor, { weekStartsOn: 0 });
      return { start: s, end: addDays(s, 7) };
    }
    return { start: startOfDay(cursor), end: addDays(startOfDay(cursor), 1) };
  }, [view, cursor]);

  const reload = useCallback(async () => {
    const data = await api.events.range(range.start, range.end);
    setEvents(data);
  }, [range.start, range.end]);

  useEffect(() => {
    (async () => {
      const cals = await api.calendars.list();
      setCalendars(cals);
      setActiveCalendars(new Set(cals.map((c) => c.id)));
    })();
  }, []);

  useEffect(() => { reload().catch(console.error); }, [reload]);

  const filtered = events.filter((e) => activeCalendars.has(e.calendarId));
  const calendarById = useMemo(() => Object.fromEntries(calendars.map((c) => [c.id, c])), [calendars]);

  const shift = (dir: -1 | 1) => {
    if (view === 'month') setCursor((c) => addMonths(c, dir));
    else if (view === 'week') setCursor((c) => addWeeks(c, dir));
    else setCursor((c) => addDays(c, dir));
  };

  return (
    <div className="flex h-screen">
      <aside className="w-64 border-r bg-white p-4 overflow-y-auto">
        <button
          onClick={() => setEditing({ mode: 'create', start: new Date() })}
          className="w-full mb-4 rounded bg-blue-600 px-3 py-2 text-white hover:bg-blue-700"
        >
          + 新しい予定
        </button>
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-sm font-semibold text-gray-700">カレンダー</h2>
          <button onClick={() => setShowCalMgr(true)} className="text-xs text-blue-600 hover:underline">管理</button>
        </div>
        <ul className="space-y-1">
          {calendars.map((c) => (
            <li key={c.id} className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={activeCalendars.has(c.id)}
                onChange={(e) => {
                  const next = new Set(activeCalendars);
                  if (e.target.checked) next.add(c.id); else next.delete(c.id);
                  setActiveCalendars(next);
                }}
              />
              <span className="w-3 h-3 rounded" style={{ background: c.color }} />
              <span className="text-sm">{c.name}</span>
            </li>
          ))}
        </ul>
      </aside>

      <main className="flex-1 flex flex-col">
        <header className="flex items-center justify-between border-b bg-white px-6 py-3">
          <div className="flex items-center gap-2">
            <button onClick={() => setCursor(startOfDay(new Date()))} className="rounded border px-3 py-1 text-sm hover:bg-gray-50">今日</button>
            <button onClick={() => shift(-1)} className="rounded border px-2 py-1 hover:bg-gray-50">‹</button>
            <button onClick={() => shift(1)} className="rounded border px-2 py-1 hover:bg-gray-50">›</button>
            <h1 className="ml-3 text-lg font-semibold">
              {view === 'month' ? format(cursor, 'yyyy年M月')
                : view === 'week' ? `${format(range.start, 'M/d')} - ${format(addDays(range.start, 6), 'M/d')}`
                : format(cursor, 'yyyy年M月d日 (eee)')}
            </h1>
          </div>
          <div className="flex gap-1">
            {(['month', 'week', 'day'] as View[]).map((v) => (
              <button key={v} onClick={() => setView(v)}
                className={`rounded px-3 py-1 text-sm ${view === v ? 'bg-blue-600 text-white' : 'border hover:bg-gray-50'}`}>
                {v === 'month' ? '月' : v === 'week' ? '週' : '日'}
              </button>
            ))}
          </div>
        </header>

        <div className="flex-1 overflow-auto p-4">
          {view === 'month' && (
            <MonthView cursor={cursor} start={range.start} events={filtered} calendarById={calendarById}
              onSelectDay={(d) => { setCursor(d); setView('day'); }}
              onEditEvent={(id) => setEditing({ mode: 'edit', eventId: id })}
              onCreateAt={(d) => setEditing({ mode: 'create', start: d })} />
          )}
          {view === 'week' && (
            <TimeGridView days={7} start={range.start} events={filtered} calendarById={calendarById}
              onEditEvent={(id) => setEditing({ mode: 'edit', eventId: id })}
              onCreateAt={(d) => setEditing({ mode: 'create', start: d })} />
          )}
          {view === 'day' && (
            <TimeGridView days={1} start={range.start} events={filtered} calendarById={calendarById}
              onEditEvent={(id) => setEditing({ mode: 'edit', eventId: id })}
              onCreateAt={(d) => setEditing({ mode: 'create', start: d })} />
          )}
        </div>
      </main>

      {editing && (
        <EventDialog
          mode={editing.mode}
          eventId={editing.eventId}
          defaultStart={editing.start}
          calendars={calendars}
          onClose={() => setEditing(null)}
          onSaved={() => { setEditing(null); reload(); }}
        />
      )}
      {showCalMgr && (
        <CalendarManager
          calendars={calendars}
          onClose={() => setShowCalMgr(false)}
          onChanged={async () => {
            const cals = await api.calendars.list();
            setCalendars(cals);
            setActiveCalendars((prev) => new Set(cals.map((c) => c.id).filter((id) => prev.has(id) || !prev.size)));
            reload();
          }}
        />
      )}
    </div>
  );
}

function MonthView(props: {
  cursor: Date; start: Date; events: EventOccurrence[];
  calendarById: Record<string, Calendar>;
  onSelectDay: (d: Date) => void;
  onEditEvent: (id: string) => void;
  onCreateAt: (d: Date) => void;
}) {
  const { cursor, start, events, calendarById, onSelectDay, onEditEvent, onCreateAt } = props;
  const days: Date[] = Array.from({ length: 42 }, (_, i) => addDays(start, i));
  const eventsByDay = new Map<string, EventOccurrence[]>();
  for (const e of events) {
    const key = format(new Date(e.startTime), 'yyyy-MM-dd');
    const arr = eventsByDay.get(key) ?? [];
    arr.push(e);
    eventsByDay.set(key, arr);
  }

  return (
    <div className="rounded border bg-white">
      <div className="grid grid-cols-7 border-b text-sm font-medium text-gray-600">
        {['日', '月', '火', '水', '木', '金', '土'].map((d) => (
          <div key={d} className="p-2 text-center">{d}</div>
        ))}
      </div>
      <div className="grid grid-cols-7">
        {days.map((d) => {
          const key = format(d, 'yyyy-MM-dd');
          const dayEvents = eventsByDay.get(key) ?? [];
          const muted = !isSameMonth(d, cursor);
          const today = isSameDay(d, new Date());
          return (
            <div key={key}
              className={`min-h-[110px] border-b border-r p-1 ${muted ? 'bg-gray-50 text-gray-400' : ''}`}
              onDoubleClick={() => onCreateAt(addHours(startOfDay(d), 9))}>
              <div className="flex items-center justify-between">
                <button onClick={() => onSelectDay(d)}
                  className={`text-sm ${today ? 'bg-blue-600 text-white rounded-full w-6 h-6 flex items-center justify-center' : ''}`}>
                  {format(d, 'd')}
                </button>
              </div>
              <ul className="mt-1 space-y-0.5">
                {dayEvents.slice(0, 4).map((e) => (
                  <li key={e.occurrenceId}>
                    <button onClick={() => onEditEvent(e.id)}
                      className="w-full truncate rounded px-1 text-xs text-white hover:opacity-90 text-left"
                      style={{ background: calendarById[e.calendarId]?.color ?? '#4285F4' }}>
                      {e.isAllDay ? '' : format(new Date(e.startTime), 'HH:mm') + ' '}
                      {e.title}
                    </button>
                  </li>
                ))}
                {dayEvents.length > 4 && <li className="text-xs text-gray-500">+{dayEvents.length - 4}件</li>}
              </ul>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function TimeGridView(props: {
  days: number; start: Date; events: EventOccurrence[];
  calendarById: Record<string, Calendar>;
  onEditEvent: (id: string) => void;
  onCreateAt: (d: Date) => void;
}) {
  const { days, start, events, calendarById, onEditEvent, onCreateAt } = props;
  const hours = Array.from({ length: 24 }, (_, i) => i);
  const dayDates = Array.from({ length: days }, (_, i) => addDays(start, i));

  return (
    <div className="rounded border bg-white overflow-hidden">
      <div className="grid" style={{ gridTemplateColumns: `60px repeat(${days}, 1fr)` }}>
        <div />
        {dayDates.map((d) => (
          <div key={d.toISOString()} className={`border-l border-b p-2 text-center text-sm ${isSameDay(d, new Date()) ? 'font-bold text-blue-600' : ''}`}>
            {format(d, 'M/d (eee)')}
          </div>
        ))}
        {hours.map((h) => (
          <div key={`row-${h}`} className="contents">
            <div className="border-t px-2 py-1 text-right text-xs text-gray-500">{String(h).padStart(2, '0')}:00</div>
            {dayDates.map((d) => {
              const cellStart = addHours(startOfDay(d), h);
              const cellEnd = addHours(cellStart, 1);
              const cellEvents = events.filter((e) => {
                const es = new Date(e.startTime), ee = new Date(e.endTime);
                return es < cellEnd && ee > cellStart && es.getHours() === h && isSameDay(es, d);
              });
              return (
                <div key={`${d.toISOString()}-${h}`}
                  className="relative min-h-[40px] border-l border-t"
                  onDoubleClick={() => onCreateAt(cellStart)}>
                  {cellEvents.map((e) => (
                    <button key={e.occurrenceId} onClick={() => onEditEvent(e.id)}
                      className="absolute inset-x-1 top-0.5 truncate rounded px-1 text-xs text-white text-left hover:opacity-90"
                      style={{ background: calendarById[e.calendarId]?.color ?? '#4285F4' }}>
                      {format(new Date(e.startTime), 'HH:mm')} {e.title}
                    </button>
                  ))}
                </div>
              );
            })}
          </div>
        ))}
      </div>
    </div>
  );
}
