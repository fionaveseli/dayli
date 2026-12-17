import type { DayIndex, Reminder } from '../data/types';

/**
 * Shared reminders: one person shares a reminder (say, the school pickup) with one other person.
 * Both see it, either can say "I'll do it" for a day, and either can tick it off for both.
 */

/** Who did something on a shared reminder. */
export type Side = 'owner' | 'member';

/** What happened on one day: who is doing it, and who ticked it off. */
export type ShareDay = { taken?: Side; done?: Side };

export type Share = {
  id: string;
  reminderId: string;
  /** Shown to the other person. */
  ownerName: string;
  memberName: string;
  /** Null until someone joins with the code. */
  memberId: string | null;
  code: string;
  /** Local `YYYY-MM-DD` dates. */
  days: Record<string, ShareDay>;
};

/** A reminder someone else shared with me, as the server hands it over. */
export type SharedWithMe = Share & {
  title: string;
  cat: Reminder['cat'];
  weekdays: DayIndex[];
  time: number;
  lead: number;
  leave: boolean;
  note: string;
  startsOn: string;
  endsOn: string | null;
};

/** No 0/O or 1/I/L: easy to read out over the phone. */
export const CODE_LETTERS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
export const CODE_LENGTH = 6;

export function makeCode(rand: () => number = Math.random): string {
  let s = '';
  for (let i = 0; i < CODE_LENGTH; i++)
    s += CODE_LETTERS[Math.floor(rand() * CODE_LETTERS.length) % CODE_LETTERS.length];
  return s;
}

/** "abc-234 " → "ABC234"; anything that can't be a code → null. */
export function cleanCode(input: string): string | null {
  const s = input.toUpperCase().replace(/[\s-]/g, '').replace(/O/g, '0').replace(/[IL]/g, '1');
  if (s.length !== CODE_LENGTH) return null;
  return [...s].every((ch) => CODE_LETTERS.includes(ch)) ? s : null;
}

/** "ABC234" → "ABC-234", for reading aloud. */
export const showCode = (code: string) => `${code.slice(0, 3)}-${code.slice(3)}`;

export const otherSide = (me: Side): Side => (me === 'owner' ? 'member' : 'owner');

/** The name for a side, as `me` sees it. */
export function nameOf(s: Share, side: Side, me: Side): string {
  if (side === me) return 'You';
  const n = (side === 'owner' ? s.ownerName : s.memberName).trim();
  return n || 'They';
}

/** "Sam is doing it today", "You ticked it off", "Nobody’s on it yet". */
export function whoLine(s: Share, date: string, me: Side): string {
  if (!s.memberId) return 'Waiting for them to join';
  const d = s.days[date] ?? {};
  if (d.done) return d.done === me ? 'You ticked it off' : `${nameOf(s, d.done, me)} ticked it off`;
  if (d.taken)
    return d.taken === me ? 'You’re doing it today' : `${nameOf(s, d.taken, me)} is doing it today`;
  return 'Nobody’s on it yet';
}

/** "Shared with Sam" / "From Ana": who else is on it. */
export function withLine(s: Share, me: Side): string {
  if (me === 'member') return `From ${s.ownerName.trim() || 'someone'}`;
  return s.memberId ? `Shared with ${s.memberName.trim() || 'someone'}` : 'Invite sent';
}

/** The day after someone says "I'll do it" (or lets go of it). */
export function takeDay(day: ShareDay | undefined, me: Side, take: boolean): ShareDay {
  const d = { ...(day ?? {}) };
  if (take) d.taken = me;
  else if (d.taken === me) delete d.taken;
  return d;
}

/** The day after someone ticks it off (or unticks it). */
export function tickDay(day: ShareDay | undefined, me: Side, done: boolean): ShareDay {
  const d = { ...(day ?? {}) };
  if (done) d.done = me;
  else delete d.done;
  return d;
}

/** Whether I should get the alert today: not when it's done, or the other person is doing it. */
export const alertsMe = (s: Share, date: string, me: Side) => {
  const d = s.days[date] ?? {};
  return !d.done && (!d.taken || d.taken === me);
};

export type Reconcile = 'push-done' | 'push-undone' | 'pull-done' | 'pull-undone' | null;

/**
 * Keeps the owner's own tick (on their reminder) and the shared tick the same for one day.
 * The owner's change since last time wins; otherwise the shared state is brought in.
 * `before` is the owner's tick the last time they matched.
 */
export function reconcile(
  before: boolean | undefined,
  mine: boolean,
  day: ShareDay | undefined,
): Reconcile {
  const shared = !!day?.done;
  if (mine === shared) return null;
  // Nothing to compare with yet (the app just opened): a tick on either side counts.
  if (before === undefined) return mine ? 'push-done' : 'pull-done';
  if (before !== mine) return mine ? 'push-done' : 'push-undone';
  return shared ? 'pull-done' : 'pull-undone';
}

const activeOn = (x: { startsOn: string; endsOn: string | null }, date: string) =>
  x.startsOn <= date && (x.endsOn == null || date <= x.endsOn);

/** The id a shared reminder carries in the member's lists and notifications. */
export const SHARE_PREFIX = 'share:';
export const shareIdOf = (id: string) =>
  id.startsWith(SHARE_PREFIX) ? id.slice(SHARE_PREFIX.length) : null;

/**
 * A shared reminder as a reminder in this week, for the member: on the days it is active,
 * ticked on days it was done. For alerts (`quiet`), days the owner is doing it count as done too.
 * `dates` are this week's dates, Monday first.
 */
export function asReminder(s: SharedWithMe, dates: string[], quiet = false): Reminder {
  const days = s.weekdays.filter((d) => dates[d] && activeOn(s, dates[d]));
  return {
    id: SHARE_PREFIX + s.id,
    title: s.title,
    cat: s.cat,
    days,
    time: s.time,
    lead: s.lead,
    leave: s.leave,
    note: s.note,
    nag: false,
    doneDays: days.filter((d) =>
      quiet ? !alertsMe(s, dates[d], 'member') : !!s.days[dates[d]]?.done,
    ),
  };
}
