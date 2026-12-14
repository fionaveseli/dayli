import type {
  Category,
  DayIndex,
  Fixed,
  PlaceTrigger,
  PlanData,
  Reminder,
  Task,
  TravelMode,
} from '../data/types';

export type Kind = 'flex' | 'fixed' | 'rem';

export type EditorTarget = { kind: Kind; id: string } | null;

export type Form = {
  kind: Kind;
  title: string;
  notes: string;
  cat: Category;
  dur: number;
  /** Flexible: a day, or null for the brain dump. */
  day: DayIndex | null;
  repeat: boolean;
  pri: number;
  /** Flexible: the goal and milestone it moves forward. */
  goal: string | null;
  ms: string | null;
  /** Fixed and reminder: the days it happens on. */
  days: DayIndex[];
  start: number;
  end: number;
  time: number;
  lead: number;
  leave: boolean;
  nag: boolean;
  /** Leave reminder: where you're going, where from (empty = where the phone is), and how. */
  to: string;
  from: string;
  mode: TravelMode;
  /** Reminder: at a time, or when you arrive at or leave a place. */
  where: 'time' | 'place';
  place: string;
  placeOn: PlaceTrigger;
  /** The place's position, once found or picked on the spot. */
  placeAt: { lat: number; lng: number } | null;
  /** The position was picked on the spot, not looked up from the name. */
  placePinned: boolean;
};

export function blankForm(plan: PlanData, defaults: Partial<Form> = {}): Form {
  return {
    kind: 'flex',
    title: '',
    notes: '',
    cat: 'personal',
    dur: 30,
    day: 0,
    repeat: false,
    pri: 2,
    goal: null,
    ms: null,
    days: [0],
    start: 1080,
    end: 1140,
    time: 1020,
    lead: plan.settings.defLead,
    leave: false,
    nag: plan.settings.nNag,
    to: '',
    from: '',
    mode: 'drive',
    where: 'time',
    place: '',
    placeOn: 'leave',
    placeAt: null,
    placePinned: false,
    ...defaults,
  };
}

/** The form for an existing item, or a blank one when `target` is null. */
export function formFor(plan: PlanData, target: EditorTarget): Form {
  const blank = blankForm(plan);
  if (!target) return blank;
  if (target.kind === 'flex') {
    const t = plan.tasks.find((x) => x.id === target.id);
    if (!t) return blank;
    const start = t.time ?? blank.start;
    return {
      ...blank,
      kind: 'flex',
      title: t.title,
      notes: t.notes,
      cat: t.cat,
      dur: t.dur,
      day: t.day,
      repeat: t.repeat,
      pri: t.pri,
      goal: t.goal,
      ms: t.ms,
      days: [t.day != null && t.day >= 0 ? t.day : 0],
      start,
      end: start + t.dur,
    };
  }
  if (target.kind === 'fixed') {
    const f = plan.fixed.find((x) => x.id === target.id);
    if (!f) return blank;
    return {
      ...blank,
      kind: 'fixed',
      title: f.title,
      notes: f.where,
      cat: f.cat,
      days: f.days,
      day: f.days[0] ?? 0,
      start: f.start,
      end: f.end,
      dur: f.end - f.start,
      time: f.start,
    };
  }
  const r = plan.reminders.find((x) => x.id === target.id);
  if (!r) return blank;
  return {
    ...blank,
    kind: 'rem',
    title: r.title,
    notes: r.note,
    cat: r.cat,
    days: r.days,
    day: r.days[0] ?? 0,
    time: r.time,
    lead: r.lead,
    leave: r.leave,
    nag: r.nag,
    to: r.to ?? '',
    from: r.from ?? '',
    mode: r.mode ?? 'drive',
    where: r.place ? 'place' : 'time',
    place: r.place?.name ?? '',
    placeOn: r.place?.on ?? 'leave',
    placeAt: r.place?.at ?? null,
    placePinned: !!r.place?.pinned,
  };
}

export const canSave = (f: Form) =>
  f.title.trim() !== '' &&
  (f.kind === 'flex' || f.days.length > 0) &&
  !(f.kind === 'rem' && f.where === 'place' && !f.place.trim() && !f.placeAt);

/** The name a place reminder shows, when the place was picked on the spot without one. */
export const HERE = 'this place';

const newId = (p: string) =>
  `${p}${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`;
const sortDays = (d: DayIndex[]) => [...d].sort((a, b) => a - b);

/**
 * Applies the form to the plan. Same type updates in place; a different type
 * removes the original and adds the new one, like the prototype.
 */
export function saveForm(plan: PlanData, target: EditorTarget, f: Form): PlanData {
  const title = f.title.trim();
  const same = target?.kind === f.kind;
  let { tasks, fixed, reminders } = plan;
  if (target && !same) {
    tasks = tasks.filter((x) => !(target.kind === 'flex' && x.id === target.id));
    fixed = fixed.filter((x) => !(target.kind === 'fixed' && x.id === target.id));
    reminders = reminders.filter((x) => !(target.kind === 'rem' && x.id === target.id));
  }
  const days = f.days.length ? sortDays(f.days) : [0];

  if (f.kind === 'flex') {
    const patch = {
      title,
      notes: f.notes,
      cat: f.cat,
      dur: f.dur,
      day: f.day,
      repeat: f.repeat,
      pri: f.pri,
      goal: f.goal,
      ms: f.goal ? f.ms : null,
    };
    if (same) {
      tasks = tasks.map((t) =>
        t.id === target!.id ? { ...t, ...patch, time: f.day !== t.day ? null : t.time } : t,
      );
    } else {
      const t: Task = { id: newId('t'), done: false, time: null, ...patch };
      tasks = [...tasks, t];
    }
  } else if (f.kind === 'fixed') {
    const patch = {
      title,
      cat: f.cat,
      days,
      start: f.start,
      end: Math.max(f.end, f.start + 15),
      where: f.notes,
    };
    fixed = same
      ? fixed.map((x) => (x.id === target!.id ? { ...x, ...patch } : x))
      : [...fixed, { id: newId('f'), ...patch } as Fixed];
  } else if (f.where === 'place') {
    // A place has no clock, journey or repeat alerts: it goes off once as you get there or leave.
    const place = {
      name: f.place.trim() || HERE,
      on: f.placeOn,
      ...(f.placeAt ? { at: f.placeAt } : {}),
      ...(f.placeAt && f.placePinned ? { pinned: true } : {}),
    };
    const patch = {
      title,
      cat: f.cat,
      days,
      time: f.time,
      lead: 0,
      leave: false,
      note: f.notes,
      nag: false,
      to: '',
      from: '',
      mode: f.mode,
      trip: undefined,
      place,
    };
    reminders = same
      ? reminders.map((x) => (x.id === target!.id ? { ...x, ...patch, snooze: {} } : x))
      : [...reminders, { id: newId('r'), doneDays: [], ...patch } as Reminder];
  } else {
    const patch = {
      title,
      cat: f.cat,
      days,
      time: f.time,
      lead: f.lead,
      leave: f.leave,
      note: f.notes,
      nag: f.nag,
      to: f.leave ? f.to.trim() : '',
      from: f.leave && f.to.trim() ? f.from.trim() : '',
      mode: f.mode,
      place: undefined,
    };
    reminders = same
      ? reminders.map((x) => (x.id === target!.id ? { ...x, ...patch, snooze: {} } : x))
      : [...reminders, { id: newId('r'), doneDays: [], ...patch } as Reminder];
  }
  return { ...plan, tasks, fixed, reminders };
}

export function deleteTarget(plan: PlanData, target: NonNullable<EditorTarget>): PlanData {
  return {
    ...plan,
    tasks: target.kind === 'flex' ? plan.tasks.filter((x) => x.id !== target.id) : plan.tasks,
    fixed: target.kind === 'fixed' ? plan.fixed.filter((x) => x.id !== target.id) : plan.fixed,
    reminders:
      target.kind === 'rem' ? plan.reminders.filter((x) => x.id !== target.id) : plan.reminders,
  };
}
