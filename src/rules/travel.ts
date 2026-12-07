import type { DayIndex, Reminder, TravelMode, Trip } from '../data/types';
import { fmtD } from './format';

/** Minutes to get out of the door, added to the journey. */
export const READY_MIN = 5;
/** A journey for today or tomorrow is worked out again after this long (traffic changes). */
export const TRIP_FRESH_MIN = 180;

export const MODES: { value: TravelMode; label: string; by: string }[] = [
  { value: 'drive', label: 'Car', by: 'by car' },
  { value: 'transit', label: 'Transit', by: 'by transit' },
  { value: 'walk', label: 'Walk', by: 'on foot' },
  { value: 'cycle', label: 'Bike', by: 'by bike' },
];
export const modeBy = (m: TravelMode = 'drive') => MODES.find((x) => x.value === m)!.by;

type TripFields = Pick<Reminder, 'leave' | 'lead'> &
  Partial<Pick<Reminder, 'to' | 'from' | 'mode' | 'trip'>>;

const norm = (s?: string) => (s ?? '').trim().replace(/\s+/g, ' ').toLowerCase();

/** Leave reminders with a destination use the journey time. */
export const wantsTrip = (r: TripFields) => r.leave && norm(r.to) !== '';

/** Identifies the trip: mode, from and to. */
export const tripKey = (r: TripFields) => `${r.mode ?? 'drive'}|${norm(r.from)}|${norm(r.to)}`;

/** The journey that applies to this reminder now, if one is known. */
export function journeyOf(r: TripFields): Trip | null {
  return wantsTrip(r) && r.trip && r.trip.key === tripKey(r) ? r.trip : null;
}

/** Minutes before `time` that the alert comes: the journey and a moment to get ready, or the set lead. */
export function leadOf(r: TripFields): number {
  const j = journeyOf(r);
  return j ? j.min + READY_MIN : r.lead;
}

/** "25 min by car", or null when the journey is not known. */
export function tripLine(r: TripFields): string | null {
  const j = journeyOf(r);
  return j ? `${fmtD(j.min)} ${modeBy(r.mode)}` : null;
}

/**
 * Whether the journey should be worked out (again): the trip changed, or it is for today or
 * tomorrow and was worked out a while ago.
 */
export function tripStale(r: Reminder, now: Date, today: DayIndex): boolean {
  if (!wantsTrip(r)) return false;
  if (!journeyOf(r)) return true;
  const soon = r.days.includes(today) || r.days.includes((today + 1) % 7);
  const age = (now.getTime() - new Date(r.trip!.at).getTime()) / 60000;
  return soon && !(age < TRIP_FRESH_MIN);
}

export type Point = { lat: number; lng: number };

/** Straight-line distance in kilometres. */
export function kmBetween(a: Point, b: Point): number {
  const rad = (x: number) => (x * Math.PI) / 180;
  const dLat = rad(b.lat - a.lat);
  const dLng = rad(b.lng - a.lng);
  const h =
    Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.min(1, Math.sqrt(h)));
}

// Roads wind (detour), average speeds in town (km/h), and fixed time (parking, waiting).
const EST: Record<TravelMode, { detour: number; kmh: number; extra: number }> = {
  drive: { detour: 1.3, kmh: 30, extra: 5 },
  transit: { detour: 1.3, kmh: 18, extra: 10 },
  walk: { detour: 1.25, kmh: 4.8, extra: 0 },
  cycle: { detour: 1.25, kmh: 15, extra: 0 },
};

/** A journey estimate from straight-line distance, rounded up to 5 minutes. */
export function estimateMin(km: number, mode: TravelMode = 'drive'): number {
  const e = EST[mode];
  const min = ((km * e.detour) / e.kmh) * 60 + e.extra;
  return Math.max(5, Math.ceil(min / 5) * 5);
}
