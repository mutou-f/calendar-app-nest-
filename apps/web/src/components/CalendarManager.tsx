'use client';

import { useState } from 'react';
import { api, type Calendar } from '@/lib/api';

interface Props {
  calendars: Calendar[];
  onClose: () => void;
  onChanged: () => void;
}

const COLORS = ['#4285F4', '#EA4335', '#FBBC04', '#34A853', '#A142F4', '#F06292', '#00ACC1'];

export default function CalendarManager({ calendars, onClose, onChanged }: Props) {
  const [name, setName] = useState('');
  const [color, setColor] = useState(COLORS[0]);

  const add = async () => {
    if (!name.trim()) return;
    await api.calendars.create({ name: name.trim(), color, isDefault: calendars.length === 0 });
    setName('');
    onChanged();
  };

  const remove = async (id: string) => {
    if (!confirm('このカレンダーと含まれる予定をすべて削除しますか？')) return;
    await api.calendars.remove(id);
    onChanged();
  };

  const setDefault = async (id: string) => {
    await api.calendars.update(id, { isDefault: true });
    onChanged();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40">
      <div className="w-full max-w-md rounded-lg bg-white p-6 shadow-xl">
        <h2 className="mb-4 text-lg font-semibold">カレンダー管理</h2>
        <ul className="mb-4 space-y-2">
          {calendars.map((c) => (
            <li key={c.id} className="flex items-center gap-2">
              <span className="w-4 h-4 rounded" style={{ background: c.color }} />
              <span className="flex-1 text-sm">{c.name}</span>
              {c.isDefault ? (
                <span className="text-xs text-gray-500">既定</span>
              ) : (
                <button onClick={() => setDefault(c.id)} className="text-xs text-blue-600 hover:underline">既定にする</button>
              )}
              <button onClick={() => remove(c.id)} className="text-xs text-red-600 hover:underline">削除</button>
            </li>
          ))}
        </ul>
        <div className="border-t pt-4">
          <div className="mb-2 text-sm font-medium">新規追加</div>
          <input className="w-full rounded border px-3 py-2 mb-2" placeholder="カレンダー名"
            value={name} onChange={(e) => setName(e.target.value)} />
          <div className="flex gap-2 mb-3">
            {COLORS.map((c) => (
              <button key={c} onClick={() => setColor(c)}
                className={`w-6 h-6 rounded ${color === c ? 'ring-2 ring-offset-2 ring-blue-500' : ''}`}
                style={{ background: c }} />
            ))}
          </div>
          <button onClick={add} className="w-full rounded bg-blue-600 px-3 py-2 text-white hover:bg-blue-700">追加</button>
        </div>
        <div className="mt-4 flex justify-end">
          <button onClick={onClose} className="rounded border px-3 py-1.5 text-sm hover:bg-gray-50">閉じる</button>
        </div>
      </div>
    </div>
  );
}
