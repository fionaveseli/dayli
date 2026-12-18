export type Category = 'work' | 'client' | 'portfolio' | 'interview' | 'fitness' | 'personal';

/** Day index: 0 = Monday … 6 = Sunday. Times are minutes since midnight. */
export type DayIndex = number;

export type Fixed = {
  id: string;
  title: string;
  cat: Category;
  days: DayIndex[];
  start: number;
  end: number;
  where: string;
  cutBy?: Reminder;
  /** Set when it comes from a calendar on the phone: the calendar's name. Read-only in Dayli. */
  from?: string;
};

export type Task = {
  id: string;
  title: string;
  cat: Category;
  dur: number;
  /** null = brain dump, -1 = yesterday (completed history) */
  day: DayIndex | null;
  time: number | null;
  done: boolean;
  notes: string;
  goal: string | null;
  ms: string | null;
  pri: number;
  repeat: boolean;
  rolled?: boolean;
  /** How many times it has moved forward unfinished since the user last decided on it. */
  rolls?: number;
};

export type Reminder = {
  id: string;
  title: string;
  days: DayIndex[];
  time: number;
  /** heads-up in minutes before `time` */
  lead: number;
  /** "time to leave": ends any fixed block it falls inside */
  leave: boolean;
  note: string;
  cat: Category;
  doneDays: DayIndex[];
  nag: boolean;
  snooze?: Record<number, number>;
  /** "Time to leave": where you're going. With it, the alert uses the journey time, not `lead`. */
  to?: string;
  /** Where you leave from. Empty means wherever the phone is. */
  from?: string;
  mode?: TravelMode;
  /** The last journey worked out for this trip. */
  trip?: Trip;
  /** A place reminder: it comes when you arrive at or leave this place, not at `time`. */
  place?: ReminderPlace;
};

/** Arriving at or leaving a place. */
export type PlaceTrigger = 'arrive' | 'leave';

/** Where a place reminder goes off. `at` is unset until the place is found (or picked on the spot). */
export type ReminderPlace = {
  name: string;
  on: PlaceTrigger;
  at?: { lat: number; lng: number };
  /** Picked on the spot ("use where I am"), so renaming it keeps the position. */
  pinned?: boolean;
};

export type TravelMode = 'drive' | 'transit' | 'walk' | 'cycle';

/** A journey time, and the trip it was worked out for. */
export type Trip = {
  min: number;
  /** `tripKey` of the reminder when it was worked out: a changed place or mode makes it stale. */
  key: string;
  /** When it was worked out, as an ISO time. */
  at: string;
  /** True when it came from a route service (traffic and timetables), false for a distance estimate. */
  live: boolean;
};

/** A bigger thing the user is working toward. `due` is a local `YYYY-MM-DD` date, or null for ongoing. */
export type Goal = {
  id: string;
  title: string;
  /** Short name for chips. */
  short: string;
  why: string;
  cat: Category;
  due: string | null;
  /** The chapter it belongs to, if any. */
  chapterId: string | null;
};

/** A step on the way to a goal, with a soft target date. */
export type Milestone = {
  id: string;
  goalId: string;
  title: string;
  due: string | null;
  /** Marks a milestone reached when it has no tasks to count. */
  done: boolean;
  /** Order within the goal. */
  pos: number;
};

/** What a chapter repeats each week: `freq` sessions of `dur` minutes, placed on the lightest days. */
export type RhythmItem = { title: string; cat: Category; freq: number; dur: number };

/** A stretch of time with its own goals and rhythm. Dates are local `YYYY-MM-DD`. */
export type Chapter = {
  id: string;
  name: string;
  start: string;
  end: string;
  color: 'powder' | 'sage' | 'lav' | 'peach' | 'butter' | 'blush';
  desc: string;
  /** How a closed chapter went. */
  summary: string;
  rhythm: RhythmItem[];
};

export type Settings = {
  theme: 'system' | 'light' | 'dark';
  wake: number;
  sleep: number;
  workStart: number;
  workEnd: number;
  buffer: number;
  protectEvening: boolean;
  restDay: DayIndex;
  weekStart: string;
  timeFmt: string;
  nMorning: boolean;
  nNudge: boolean;
  nWeekly: boolean;
  nMilestone: boolean;
  nNag: boolean;
  nCritical: boolean;
  defLead: number;
  autoRoll: boolean;
  rollAsk: boolean;
  capGuard: boolean;
  planTime: number;
  /** IANA time zone, e.g. `Europe/Tirane`. */
  timeZone?: string;
  /** Place reminders ("when I leave the office"). Off until the user turns them on. */
  placeOn?: boolean;
  /** Anonymous usage counts (Settings → Privacy). On unless turned off. */
  shareUsage?: boolean;
  /** Anonymous crash reports (Settings → Privacy). On unless turned off. */
  shareCrashes?: boolean;
};

/** What the daily autopilot has already done. Dates are local `YYYY-MM-DD`. */
export type Autopilot = {
  /** The day whose plan was approved, and the minute it happened. */
  approved?: { date: string; at: number };
  /** The last day whose unfinished tasks were moved forward (or left on purpose). */
  rolledThrough?: string;
  /** The Monday of the last week whose rhythm sessions were created. */
  rhythmWeek?: string;
  /** The Monday of the last week set up by the Sunday reset (or skipped). */
  resetWeek?: string;
};

export type PlanData = {
  fixed: Fixed[];
  tasks: Task[];
  reminders: Reminder[];
  settings: Settings;
  autopilot?: Autopilot;
};

export type ReminderWithAt = Reminder & { at: number; done: boolean };
export type LoadKind = 'light' | 'balanced' | 'full' | 'over';
export type Load = { r: number; k: LoadKind; empty: boolean; label: string };
export type DayInfo = {
  fixed: Fixed[];
  flex: Task[];
  free: number;
  planned: number;
  left: number;
  load: Load;
};
export type Gap = { s: number; e: number };
export type RolloverMove = { t: Task; to: DayIndex | null; why: string };
export type ParsedReminder = { title: string; time: number; lead: number; leave: boolean };
export type ParsedPlaceReminder = { title: string; place: string; on: PlaceTrigger };
