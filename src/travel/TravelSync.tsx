import { useEffect, useRef } from 'react';
import { AppState } from 'react-native';
import type { Reminder } from '../data/types';
import { dayIndexOf } from '../notifications/plan';
import { leadOf, tripKey, tripStale } from '../rules/travel';
import { usePlan } from '../store';
import { findTrip } from './journey';

/** After a journey can't be worked out, wait this long before trying the same trip again. */
const RETRY_MS = 30 * 60 * 1000;

const listeners = new Set<() => void>();
/** Work out journeys now, e.g. right after location access was given. */
export const refreshTravel = () => listeners.forEach((f) => f());

/** The next time this reminder says "leave", for traffic at that hour. */
function nextLeave(r: Reminder, now: Date): Date {
  for (let i = 0; i < 8; i++) {
    const d = new Date(now);
    d.setDate(d.getDate() + i);
    d.setHours(0, r.time - leadOf(r), 0, 0);
    if (r.days.includes(dayIndexOf(d)) && d > now) return d;
  }
  return now;
}

/**
 * Keeps leave reminders' journey times current: when a destination or mode changes, and again
 * on the day (when the app opens), so the "time to leave" alert reflects the real journey.
 */
export function TravelSync() {
  const { ready, reminders, apply } = usePlan();
  const latest = useRef(reminders);
  const busy = useRef(new Set<string>());
  const failed = useRef(new Map<string, number>());

  useEffect(() => {
    latest.current = reminders;
  }, [reminders]);

  useEffect(() => {
    if (!ready) return;
    const run = (force = false) => {
      const now = new Date();
      for (const r of latest.current) {
        const key = `${r.id}:${tripKey(r)}`;
        if (!tripStale(r, now, dayIndexOf(now)) || busy.current.has(key)) continue;
        const tried = failed.current.get(key);
        if (!force && tried && now.getTime() - tried < RETRY_MS) continue;
        busy.current.add(key);
        findTrip(r, nextLeave(r, now), now)
          .then((trip) => {
            if (!trip) {
              failed.current.set(key, Date.now());
              return;
            }
            failed.current.delete(key);
            // Only if the trip is still the same one (it may have been edited meanwhile).
            apply((p) => ({
              ...p,
              reminders: p.reminders.map((x) =>
                x.id === r.id && tripKey(x) === trip.key ? { ...x, trip } : x,
              ),
            }));
          })
          .catch(() => failed.current.set(key, Date.now()))
          .finally(() => busy.current.delete(key));
      }
    };
    run();
    const again = () => run(true);
    listeners.add(again);
    const sub = AppState.addEventListener('change', (s) => s === 'active' && run());
    return () => {
      listeners.delete(again);
      sub.remove();
    };
  }, [ready, reminders, apply]);
  return null;
}
