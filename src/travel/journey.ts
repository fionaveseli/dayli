import type { Reminder, Trip } from '../data/types';
import { estimateMin, kmBetween, tripKey, type Point } from '../rules/travel';
import { supabase } from '../sync/client';
import { geocode, here } from './device';

type Place = string | Point;

/** Asks the travel-time Edge Function for the journey with traffic or timetables. */
async function routeMin(from: Place, to: string, r: Reminder, leaveAt: Date) {
  if (!supabase) return null;
  const { data: auth } = await supabase.auth.getSession();
  if (!auth.session) return null;
  const { data, error } = await supabase.functions.invoke('travel-time', {
    body: { from, to, mode: r.mode ?? 'drive', departAt: leaveAt.toISOString() },
  });
  const min = Number(data?.min);
  return error || !Number.isFinite(min) || min <= 0 ? null : Math.round(min);
}

/**
 * Works out the journey for a leave reminder: from the route service when it is set up,
 * otherwise an estimate from the distance. Null when a place can't be found or the phone's
 * location is needed and not allowed.
 */
export async function findTrip(r: Reminder, leaveAt: Date, now = new Date()): Promise<Trip | null> {
  const to = (r.to ?? '').trim();
  if (!r.leave || !to) return null;
  const fromText = (r.from ?? '').trim();
  const from: Place | null = fromText || (await here().catch(() => null));
  if (!from) return null;
  const base = { key: tripKey(r), at: now.toISOString() };

  const live = await routeMin(from, to, r, leaveAt).catch(() => null);
  if (live) return { ...base, min: live, live: true };

  const [a, b] = await Promise.all([
    typeof from === 'string' ? geocode(from).catch(() => null) : from,
    geocode(to).catch(() => null),
  ]);
  if (!a || !b) return null;
  return { ...base, min: estimateMin(kmBetween(a, b), r.mode), live: false };
}
