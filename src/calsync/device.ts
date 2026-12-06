import * as Calendar from 'expo-calendar/legacy';
import { Platform } from 'react-native';

import type { CalEvent } from './events';

/** A calendar on the phone: Apple (iCloud), Google, Exchange or local. */
export type PhoneCalendar = { id: string; title: string; account: string; color: string };

export type Access = 'granted' | 'denied' | 'undetermined';

export async function calendarAccess(ask: boolean): Promise<Access> {
  if (Platform.OS === 'web') return 'denied';
  const r = ask
    ? await Calendar.requestCalendarPermissionsAsync()
    : await Calendar.getCalendarPermissionsAsync();
  if (r.granted) return 'granted';
  return r.canAskAgain ? 'undetermined' : 'denied';
}

export async function phoneCalendars(): Promise<PhoneCalendar[]> {
  const cs = await Calendar.getCalendarsAsync(Calendar.EntityTypes.EVENT);
  return cs
    .filter((c) => c.isVisible !== false)
    .map((c) => ({
      id: c.id,
      title: c.title,
      account: c.source?.name ?? '',
      color: c.color,
    }))
    .sort((a, b) => a.account.localeCompare(b.account) || a.title.localeCompare(b.title));
}

export async function phoneEvents(ids: string[], from: Date, to: Date): Promise<CalEvent[]> {
  if (!ids.length) return [];
  const es = await Calendar.getEventsAsync(ids, from, to);
  return es.map((e) => ({
    id: e.id,
    calendarId: e.calendarId,
    title: e.title ?? '',
    location: e.location,
    start: e.startDate,
    end: e.endDate,
    allDay: e.allDay,
    availability: e.availability,
    status: e.status,
  }));
}
