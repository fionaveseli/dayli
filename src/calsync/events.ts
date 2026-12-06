import { guessCat } from '../import/csv';
import type { DatedFixed, DatedPlan } from '../sync/dated';
import { addKey, keyOf, parseKey, type DateKey } from '../sync/dates';

/** An event as the phone's calendar hands it over. */
export type CalEvent = {
  id: string;
  calendarId: string;
  title: string;
  location?: string | null;
  start: Date | string;
  end: Date | string;
  allDay: boolean;
  /** "free" events (shown as free in Google or Apple Calendar) don't block time. */
  availability?: string;
  status?: string;
};

export type CalInfo = { id: string; title: string };

/** A calendar event shown in the plan as a one-off fixed commitment. `from` names its calendar. */
export type SyncedFixed = DatedFixed & { from: string };

/** How many weeks ahead, from this Monday, are read. */
export const SYNC_WEEKS = 5;

const PREFIX = 'cal:';
export const isSynced = (id: string) => id.startsWith(PREFIX);

const minutesOf = (d: Date) => d.getHours() * 60 + d.getMinutes();
const dayIdx = (k: DateKey) => (parseKey(k).getDay() + 6) % 7;

/**
 * Turns calendar events into fixed commitments, one per day they cover. All-day, free and
 * cancelled events are left out, since they don't take a slot of the day. An event over
 * midnight is split at it.
 */
export function eventsToFixed(events: CalEvent[], calendars: CalInfo[]): SyncedFixed[] {
  const names = new Map(calendars.map((c) => [c.id, c.title]));
  const out = new Map<string, SyncedFixed>();
  for (const e of events) {
    if (e.allDay) continue;
    if (e.availability === 'free' || e.status === 'canceled' || e.status === 'cancelled') continue;
    const s = new Date(e.start);
    const en = new Date(e.end);
    if (isNaN(s.getTime()) || isNaN(en.getTime()) || en <= s) continue;
    const first = keyOf(s);
    const last = keyOf(en);
    for (let k = first; k <= last; k = addKey(k, 1)) {
      const start = k === first ? minutesOf(s) : 0;
      const end = k === last ? minutesOf(en) : 1440;
      if (end <= start) continue;
      const id = `${PREFIX}${e.id}:${k}:${start}`;
      out.set(id, {
        id,
        title: e.title.trim() || 'Busy',
        cat: guessCat(e.title),
        days: [dayIdx(k)],
        start,
        end,
        where: (e.location ?? '').trim(),
        startsOn: k,
        endsOn: k,
        from: names.get(e.calendarId) ?? 'Calendar',
      });
    }
  }
  return [...out.values()].sort((a, b) =>
    a.startsOn === b.startsOn ? a.start - b.start : a.startsOn < b.startsOn ? -1 : 1,
  );
}

/** The dates read: this Monday and the weeks after it. */
export function syncWindow(now: Date): { from: Date; to: Date } {
  const from = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  from.setDate(from.getDate() - ((from.getDay() + 6) % 7));
  const to = new Date(from);
  to.setDate(to.getDate() + SYNC_WEEKS * 7);
  return { from, to };
}

const sameSlot = (f: DatedFixed, x: SyncedFixed) =>
  f.title.trim().toLowerCase() === x.title.toLowerCase() &&
  f.start === x.start &&
  f.end === x.end &&
  f.startsOn <= x.startsOn &&
  (f.endsOn == null || x.startsOn <= f.endsOn) &&
  f.days.includes(x.days[0]);

/**
 * The plan with calendar events added as fixed commitments. One that is already in the plan
 * (typed in, or brought in from a CSV) is not shown twice.
 */
export function withCalendar(d: DatedPlan, synced: SyncedFixed[]): DatedPlan {
  if (!synced.length) return d;
  const extra = synced.filter((x) => !d.fixed.some((f) => sameSlot(f, x)));
  return extra.length ? { ...d, fixed: [...d.fixed, ...extra] } : d;
}

/** Calendar events never go into the saved plan: they stay in the phone's calendar. */
export function withoutCalendar(d: DatedPlan): DatedPlan {
  return d.fixed.some((f) => isSynced(f.id))
    ? { ...d, fixed: d.fixed.filter((f) => !isSynced(f.id)) }
    : d;
}
