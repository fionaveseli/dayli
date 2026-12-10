import type { DayIndex, PlanData, Reminder, Task } from '../data/types';
import { fmtT, knownPlace, parsePlaceReminder, parseReminder, placeLine } from '../rules';

export type QuickAddOptions = {
  /** Day the item lands on; null puts a task in the brain dump. */
  day: DayIndex | null;
  /** Treat any text as a reminder (the Reminders list). */
  remOnly?: boolean;
};

export type QuickAddResult = { plan: PlanData; message: string } | null;

const newId = (p: string) =>
  `${p}${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`;
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/**
 * One line becomes a reminder ("remind me at 4 to…", "remind me when I leave the office to…")
 * or a 30 minute flexible task.
 */
export function quickAdd(plan: PlanData, text: string, opts: QuickAddOptions): QuickAddResult {
  const v = text.trim();
  if (!v) return null;
  const atPlace = parsePlaceReminder(v);
  if (atPlace) {
    const at = knownPlace(plan.reminders, atPlace.place);
    const place = { name: atPlace.place, on: atPlace.on, ...(at ? { at } : {}) };
    const reminder: Reminder = {
      id: newId('r'),
      title: atPlace.title,
      days: [opts.day ?? 0],
      time: 1080,
      lead: 0,
      leave: false,
      note: '',
      cat: 'personal',
      doneDays: [],
      nag: false,
      place,
    };
    const line = placeLine(place);
    const set = `Reminder set: ${line.charAt(0).toLowerCase()}${line.slice(1)}.`;
    const message = !plan.settings.placeOn
      ? `${set} Place reminders are off; tap it to turn them on.`
      : at
        ? set
        : `${set} If Dayli can’t find ${place.name}, tap it and use where you are.`;
    return { plan: { ...plan, reminders: [...plan.reminders, reminder] }, message };
  }
  const parsed = parseReminder(v);
  if (parsed || opts.remOnly) {
    const base = parsed ?? { title: cap(v), time: 1080, lead: 0, leave: false };
    const reminder: Reminder = {
      id: newId('r'),
      title: base.title,
      days: [opts.day ?? 0],
      time: base.time,
      lead: base.leave || parsed ? 0 : plan.settings.defLead,
      leave: base.leave,
      note: '',
      cat: 'personal',
      doneDays: [],
      nag: plan.settings.nNag,
    };
    const message = parsed
      ? `Reminder set for ${fmtT(base.time)}${
          base.leave ? '. Anything fixed ends then, so your free time is updated.' : '.'
        }`
      : 'Reminder set for 18:00. Tap it to change the time.';
    return { plan: { ...plan, reminders: [...plan.reminders, reminder] }, message };
  }
  const task: Task = {
    id: newId('t'),
    title: v,
    cat: 'personal',
    dur: 30,
    day: opts.day,
    time: null,
    done: false,
    notes: '',
    goal: null,
    ms: null,
    pri: 2,
    repeat: false,
  };
  return {
    plan: { ...plan, tasks: [...plan.tasks, task] },
    message: opts.day == null ? 'Added to your brain dump.' : 'Added to today.',
  };
}
