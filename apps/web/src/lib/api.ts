export interface Calendar {
  id: string;
  name: string;
  description: string | null;
  color: string;
  isDefault: boolean;
}

export interface ReminderInput { minutesBefore: number }

export interface EventOccurrence {
  id: string;
  occurrenceId: string;
  title: string;
  description: string | null;
  location: string | null;
  startTime: string;
  endTime: string;
  isAllDay: boolean;
  calendarId: string;
  isRecurring: boolean;
  recurrenceRule: string | null;
  parentEventId: string | null;
  reminders: { minutesBefore: number }[];
}

export interface EventDetail extends Omit<EventOccurrence, 'occurrenceId'> {
  recurrenceEnd: string | null;
}

async function req<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`/api${path}`, {
    ...init,
    headers: { 'Content-Type': 'application/json', ...(init?.headers || {}) },
    cache: 'no-store',
  });
  if (!res.ok) {
    const text = await res.text();
    throw new Error(`API ${res.status}: ${text}`);
  }
  if (res.status === 204) return undefined as T;
  return res.json();
}

export const api = {
  calendars: {
    list: () => req<Calendar[]>('/calendars'),
    create: (data: Partial<Calendar>) => req<Calendar>('/calendars', { method: 'POST', body: JSON.stringify(data) }),
    update: (id: string, data: Partial<Calendar>) =>
      req<Calendar>(`/calendars/${id}`, { method: 'PATCH', body: JSON.stringify(data) }),
    remove: (id: string) => req<{ success: boolean }>(`/calendars/${id}`, { method: 'DELETE' }),
  },
  events: {
    range: (start: Date, end: Date, calendarId?: string) => {
      const params = new URLSearchParams({ start: start.toISOString(), end: end.toISOString() });
      if (calendarId) params.set('calendarId', calendarId);
      return req<EventOccurrence[]>(`/events?${params}`);
    },
    get: (id: string) => req<EventDetail>(`/events/${id}`),
    create: (data: any) => req<EventDetail>('/events', { method: 'POST', body: JSON.stringify(data) }),
    update: (id: string, data: any) =>
      req<EventDetail>(`/events/${id}`, { method: 'PATCH', body: JSON.stringify(data) }),
    remove: (id: string) => req<{ success: boolean }>(`/events/${id}`, { method: 'DELETE' }),
  },
};
