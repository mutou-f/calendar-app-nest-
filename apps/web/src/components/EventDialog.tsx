'use client';

import { useEffect, useState } from 'react';
import { addHours, format } from 'date-fns';
import { api, type Calendar, type EventDetail } from '@/lib/api';

interface Props {
  mode: 'create' | 'edit';
  eventId?: string;
  defaultStart?: Date;
  calendars: Calendar[];
  onClose: () => void;
  onSaved: () => void;
}

const FREQ_OPTIONS = [
  { v: '', label: '繰り返さない' },
  { v: 'FREQ=DAILY', label: '毎日' },
  { v: 'FREQ=WEEKLY', label: '毎週' },
  { v: 'FREQ=MONTHLY', label: '毎月' },
  { v: 'FREQ=YEARLY', label: '毎年' },
];

const REMINDER_PRESETS = [5, 10, 15, 30, 60, 1440];

function toLocalInput(d: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export default function EventDialog({ mode, eventId, defaultStart, calendars, onClose, onSaved }: Props) {
  const initialStart = defaultStart ?? new Date();
  const initialEnd = addHours(initialStart, 1);

  const [loading, setLoading] = useState(mode === 'edit');
  const [saving, setSaving] = useState(false);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [location, setLocation] = useState('');
  const [startTime, setStartTime] = useState(toLocalInput(initialStart));
  const [endTime, setEndTime] = useState(toLocalInput(initialEnd));
  const [isAllDay, setIsAllDay] = useState(false);
  const [calendarId, setCalendarId] = useState<string>(calendars.find((c) => c.isDefault)?.id ?? calendars[0]?.id ?? '');
  const [recurrence, setRecurrence] = useState<string>('');
  const [recurrenceEnd, setRecurrenceEnd] = useState<string>('');
  const [reminders, setReminders] = useState<number[]>([]);

  useEffect(() => {
    if (mode !== 'edit' || !eventId) return;
    (async () => {
      const ev: EventDetail = await api.events.get(eventId);
      setTitle(ev.title);
      setDescription(ev.description ?? '');
      setLocation(ev.location ?? '');
      setStartTime(toLocalInput(new Date(ev.startTime)));
      setEndTime(toLocalInput(new Date(ev.endTime)));
      setIsAllDay(ev.isAllDay);
      setCalendarId(ev.calendarId);
      if (ev.recurrenceRule) setRecurrence(ev.recurrenceRule);
      if (ev.recurrenceEnd) setRecurrenceEnd(toLocalInput(new Date(ev.recurrenceEnd)));
      setReminders(ev.reminders.map((r) => r.minutesBefore));
      setLoading(false);
    })().catch((e) => { console.error(e); setLoading(false); });
  }, [mode, eventId]);

  const save = async () => {
    if (!title.trim() || !calendarId) return;
    setSaving(true);
    try {
      const payload: any = {
        title: title.trim(),
        description: description || undefined,
        location: location || undefined,
        startTime: new Date(startTime).toISOString(),
        endTime: new Date(endTime).toISOString(),
        isAllDay,
        calendarId,
        isRecurring: !!recurrence,
        recurrenceRule: recurrence || undefined,
        recurrenceEnd: recurrenceEnd ? new Date(recurrenceEnd).toISOString() : undefined,
        reminders: reminders.map((m) => ({ minutesBefore: m })),
      };
      if (mode === 'create') await api.events.create(payload);
      else if (eventId) await api.events.update(eventId, payload);
      onSaved();
    } catch (e) {
      alert(`保存失敗: ${(e as Error).message}`);
      setSaving(false);
    }
  };

  const remove = async () => {
    if (!eventId || !confirm('この予定を削除しますか？')) return;
    await api.events.remove(eventId);
    onSaved();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40">
      <div className="w-full max-w-lg rounded-lg bg-white p-6 shadow-xl">
        <h2 className="mb-4 text-lg font-semibold">{mode === 'create' ? '予定の作成' : '予定の編集'}</h2>
        {loading ? (
          <div className="py-8 text-center text-gray-500">読み込み中...</div>
        ) : (
          <div className="space-y-3">
            <input className="w-full rounded border px-3 py-2" placeholder="タイトル *"
              value={title} onChange={(e) => setTitle(e.target.value)} />
            <textarea className="w-full rounded border px-3 py-2" placeholder="説明" rows={2}
              value={description} onChange={(e) => setDescription(e.target.value)} />
            <input className="w-full rounded border px-3 py-2" placeholder="場所"
              value={location} onChange={(e) => setLocation(e.target.value)} />
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" checked={isAllDay} onChange={(e) => setIsAllDay(e.target.checked)} />
              終日
            </label>
            <div className="grid grid-cols-2 gap-2">
              <label className="text-sm">
                開始
                <input type="datetime-local" className="mt-1 w-full rounded border px-2 py-1"
                  value={startTime} onChange={(e) => {
                    const v = e.target.value;
                    setStartTime(v);
                    if (!v) return;
                    const minEnd = addHours(new Date(v), 1);
                    const currentEnd = endTime ? new Date(endTime) : null;
                    if (!currentEnd || currentEnd < minEnd) {
                      setEndTime(toLocalInput(minEnd));
                    }
                  }} />
              </label>
              <label className="text-sm">
                終了
                <input type="datetime-local" className="mt-1 w-full rounded border px-2 py-1"
                  value={endTime} onChange={(e) => setEndTime(e.target.value)} />
              </label>
            </div>
            <label className="block text-sm">
              カレンダー
              <select className="mt-1 w-full rounded border px-2 py-1"
                value={calendarId} onChange={(e) => setCalendarId(e.target.value)}>
                {calendars.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
            </label>
            <label className="block text-sm">
              繰り返し
              <select className="mt-1 w-full rounded border px-2 py-1"
                value={recurrence} onChange={(e) => setRecurrence(e.target.value)}>
                {FREQ_OPTIONS.map((o) => <option key={o.v} value={o.v}>{o.label}</option>)}
              </select>
            </label>
            {recurrence && (
              <label className="block text-sm">
                繰り返し終了日（任意）
                <input type="datetime-local" className="mt-1 w-full rounded border px-2 py-1"
                  value={recurrenceEnd} onChange={(e) => setRecurrenceEnd(e.target.value)} />
              </label>
            )}
            <div>
              <div className="text-sm font-medium mb-1">リマインダー</div>
              <div className="flex flex-wrap gap-2">
                {REMINDER_PRESETS.map((m) => {
                  const active = reminders.includes(m);
                  return (
                    <button key={m} type="button"
                      onClick={() => setReminders((r) => active ? r.filter((x) => x !== m) : [...r, m])}
                      className={`rounded-full border px-3 py-1 text-xs ${active ? 'bg-blue-600 text-white border-blue-600' : 'hover:bg-gray-50'}`}>
                      {m < 60 ? `${m}分前` : m < 1440 ? `${m / 60}時間前` : `${m / 1440}日前`}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        )}
        <div className="mt-6 flex justify-between">
          <div>
            {mode === 'edit' && (
              <button onClick={remove} className="rounded border border-red-300 px-3 py-1.5 text-sm text-red-600 hover:bg-red-50">削除</button>
            )}
          </div>
          <div className="flex gap-2">
            <button onClick={onClose} className="rounded border px-3 py-1.5 text-sm hover:bg-gray-50">キャンセル</button>
            <button onClick={save} disabled={saving || !title.trim()}
              className="rounded bg-blue-600 px-3 py-1.5 text-sm text-white hover:bg-blue-700 disabled:opacity-50">
              {saving ? '保存中...' : '保存'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
