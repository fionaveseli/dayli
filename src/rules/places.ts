import type {
  DayIndex,
  ParsedPlaceReminder,
  PlanData,
  PlaceTrigger,
  Reminder,
  ReminderPlace,
  ReminderWithAt,
} from '../data/types';
import type { Point } from './travel';

/** How close counts as "at" a place, in metres. Phones are rarely more precise than this. */
export const PLACE_RADIUS = 150;
/** iPhone watches at most 20 places for one app. */
export const MAX_PLACES = 20;

const norm = (s: string) => s.trim().replace(/\s+/g, ' ').replace(/^the /i, '').toLowerCase();

/** "When you leave the office" or "When you get to the gym". */
export function placeLine(p: ReminderPlace): string {
  return p.on === 'leave' ? `When you leave ${p.name}` : `When you get to ${p.name}`;
}

/** Place reminders on day `d`, with their done state. `at` is the end of the day: they have no clock. */
export function placeRemOn(S: PlanData, d: DayIndex): ReminderWithAt[] {
  return (S.reminders || [])
    .filter((r) => r.place && r.days.includes(d))
    .map((r) => ({ ...r, at: 24 * 60, done: (r.doneDays || []).includes(d) }));
}

/** Where a place with this name already is, from another reminder that found it. */
export function knownPlace(reminders: Reminder[], name: string, except?: string): Point | null {
  const n = norm(name);
  const hit = reminders.find((r) => r.id !== except && r.place?.at && norm(r.place.name) === n);
  return hit?.place?.at ?? null;
}

/** A region for the phone to watch; the same shape as expo-location's. */
export type PlaceRegion = {
  identifier: string;
  latitude: number;
  longitude: number;
  radius: number;
  notifyOnEnter: boolean;
  notifyOnExit: boolean;
};

/** One watched region per place reminder that has been found, up to the phone's limit. */
export function regionsFor(reminders: Reminder[]): PlaceRegion[] {
  return reminders
    .filter((r) => r.place?.at && r.days.length > 0)
    .slice(0, MAX_PLACES)
    .map((r) => ({
      identifier: r.id,
      latitude: r.place!.at!.lat,
      longitude: r.place!.at!.lng,
      radius: PLACE_RADIUS,
      notifyOnEnter: r.place!.on === 'arrive',
      notifyOnExit: r.place!.on === 'leave',
    }));
}

/** What the background alert needs to know, saved on the phone. `week` is the Monday of `doneDays`. */
export type PlaceWatch = {
  week: string;
  items: {
    id: string;
    title: string;
    note: string;
    name: string;
    on: PlaceTrigger;
    days: DayIndex[];
    doneDays: DayIndex[];
  }[];
};

export function watchList(reminders: Reminder[], week: string): PlaceWatch {
  return {
    week,
    items: reminders
      .filter((r) => r.place)
      .map((r) => ({
        id: r.id,
        title: r.title,
        note: r.note,
        name: r.place!.name,
        on: r.place!.on,
        days: r.days,
        doneDays: r.doneDays || [],
      })),
  };
}

export type PlaceAlert = { reminderId: string; day: DayIndex; title: string; body: string };

/**
 * Whether crossing into or out of a place should alert now. Only for the reminder's own event,
 * on one of its days, when it isn't ticked off and hasn't already gone off today
 * (`lastFired` is the date it last went off).
 */
export function placeAlert(
  watch: PlaceWatch | null,
  id: string,
  event: PlaceTrigger,
  day: DayIndex,
  today: string,
  week: string,
  lastFired?: string,
): PlaceAlert | null {
  const r = watch?.items.find((x) => x.id === id);
  if (!r || r.on !== event || !r.days.includes(day) || lastFired === today) return null;
  if (watch!.week === week && r.doneDays.includes(day)) return null;
  return {
    reminderId: r.id,
    day,
    title: r.on === 'leave' ? `Leaving ${r.name}` : `At ${r.name}`,
    body: `${r.title}.${r.note ? ` ${r.note}.` : ''}`,
  };
}

const WHO = "(?:i|i'm|i am|we|we're|we are)";
const VERB = '(leave|leaving|get to|getting to|get|arrive at|arrive|reach|am at|at)';

/** "Remind me when I leave the office to call mum" or "remind me to buy milk when I get home". */
export function parsePlaceReminder(v: string): ParsedPlaceReminder | null {
  const t = v.trim().replace(/[.!]$/, '');
  let verb: string;
  let place: string;
  let title: string;
  let m = t.match(
    new RegExp(
      `^remind me (?:when|once|as soon as) ${WHO} ${VERB} (.+?),? (?:to|that|about) (.+)$`,
      'i',
    ),
  );
  if (m) {
    [, verb, place, title] = m;
  } else {
    m = t.match(
      new RegExp(
        `^remind me (?:to |about |that )?(.+?),? (?:when|once|as soon as) ${WHO} ${VERB} (.+)$`,
        'i',
      ),
    );
    if (!m) return null;
    [, title, verb, place] = m;
  }
  place = place.trim();
  title = title.trim();
  if (!place || !title) return null;
  return {
    title: title.charAt(0).toUpperCase() + title.slice(1),
    place,
    on: /^leav/i.test(verb) ? 'leave' : 'arrive',
  };
}
