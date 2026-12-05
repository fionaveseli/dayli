import type { DayIndex, PlanData } from '../data/types';
import type { Tone } from '../theme/colors';
import { fmtD, fmtT } from './format';
import { remOn } from './rules';
import { CATS } from './today';

/** How long before the leave time the countdown shows on the lock screen. */
export const LEAVE_SHOW_BEFORE = 120;
/** With no travel time set, "Time to leave" stays this long before it goes away. */
export const LEAVE_GRACE = 15;

/** A "time to leave" countdown for one reminder on one day. Times are minutes since midnight. */
export type LeaveCountdown = {
  reminderId: string;
  title: string;
  note: string;
  tone: Tone;
  /** When the countdown appears. */
  showFrom: number;
  /** When to leave (the reminder's alert time, snoozes included). */
  leaveAt: number;
  /** When it goes away: the reminder's own time (when you need to be there). */
  endAt: number;
  /** "Leave at 16:00" before the leave time, "Time to leave" after. */
  soonTitle: string;
  nowTitle: string;
  /** "Pick up the kids from school at 17:00 · School is 20 min from the office" */
  sub: string;
};

/**
 * The leave countdown to show on day `d` at minute `now`: the earliest unticked "time to leave"
 * reminder whose window is open. Ticking it, or its arrival time passing, ends it.
 */
export function leaveCountdown(S: PlanData, d: DayIndex, now: number): LeaveCountdown | null {
  for (const r of remOn(S, d)) {
    if (!r.leave || r.done) continue;
    const endAt = Math.max(r.time, r.at + LEAVE_GRACE);
    const showFrom = r.at - LEAVE_SHOW_BEFORE;
    if (now < showFrom || now >= endAt) continue;
    return {
      reminderId: r.id,
      title: r.title,
      note: r.note,
      tone: CATS[r.cat].tone,
      showFrom,
      leaveAt: r.at,
      endAt,
      soonTitle: `Leave at ${fmtT(r.at)}`,
      nowTitle: 'Time to leave',
      sub: [r.time > r.at ? `${r.title} at ${fmtT(r.time)}` : r.title, r.note]
        .filter(Boolean)
        .join(' · '),
    };
  }
  return null;
}

/** What the countdown says at minute `now`, as the lock screen shows it. */
export function leaveState(c: LeaveCountdown, now: number) {
  const left = c.leaveAt - now;
  const window = c.leaveAt - c.showFrom;
  return {
    leaving: left <= 0,
    headline: left > 0 ? `Leave in ${fmtD(left)}` : c.nowTitle,
    title: left > 0 ? c.soonTitle : c.nowTitle,
    /** 0 when it appears, 1 at the leave time. */
    progress: Math.min(1, Math.max(0, (now - c.showFrom) / window)),
  };
}
