/**
 * Crash reports and simple usage counts, kept anonymous.
 *
 * Nothing here can name a person: there is no account id, no device id and no install id.
 * Event properties are a fixed list of small values (a kind, a source, a count bucket);
 * free text never leaves the phone. Crash messages are scrubbed of anything that looks like
 * an email, a link, a number or quoted text, and the stack keeps only function names.
 */

/** The events Dayli counts, and the only properties each one may carry. */
export const EVENTS = {
  /** The app was opened today (sent once per day, so daily use can be counted). */
  app_open: {},
  onboarding_done: { via: ['routine', 'csv', 'skipped'] },
  plan_approved: { via: ['card', 'notification'] },
  item_added: { kind: ['flex', 'fixed', 'rem'], via: ['editor', 'quickadd'] },
  task_done: {},
} as const satisfies Record<string, Record<string, readonly string[]>>;

export type EventName = keyof typeof EVENTS | 'crash';
export type EventProps = Record<string, string | number | boolean>;

export type TelemetryEvent = {
  name: EventName;
  props: EventProps;
  /** ISO time, rounded down to the hour so a single tap can't be timed. */
  at: string;
  platform: string;
  version: string;
};

export type Telemetry = {
  usage: boolean;
  crashes: boolean;
};

export const MAX_QUEUE = 100;
const MAX_MESSAGE = 200;
const MAX_FRAMES = 12;

/** Hour precision is enough to see trends and too coarse to follow a person. */
export function hourOf(now: Date): string {
  const d = new Date(now);
  d.setUTCMinutes(0, 0, 0);
  return d.toISOString();
}

/** Keeps only the properties the event allows, with one of the allowed values. */
export function cleanProps(name: keyof typeof EVENTS, props: Record<string, unknown> = {}) {
  const allowed: Record<string, readonly string[]> = EVENTS[name];
  const out: EventProps = {};
  for (const [k, values] of Object.entries(allowed)) {
    const v = props[k];
    if (typeof v === 'string' && values.includes(v)) out[k] = v;
  }
  return out;
}

/** Removes anything in an error message that could be personal. */
export function scrub(text: string): string {
  return text
    .replace(/[^\s@]+@[^\s@]+/g, '‹email›')
    .replace(/\b[a-z][a-z0-9+.-]*:\/\/\S+/gi, '‹link›')
    .replace(/(["'“‘`]).*?(["'”’`])/g, '‹text›')
    .replace(/\d+/g, '#')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, MAX_MESSAGE);
}

/** Function names from a stack trace, without file paths, lines or arguments. */
export function stackNames(stack: string | undefined): string[] {
  if (!stack) return [];
  const names: string[] = [];
  for (const line of stack.split('\n')) {
    // V8: "    at fn (file:1:2)" · Hermes/JSC: "fn@file:1:2"
    const m = line.match(/^\s*at\s+([\w$.<>]+)\s+\(/) ?? line.match(/^\s*([\w$.<>]+)@/);
    if (m) names.push(m[1]);
    if (names.length >= MAX_FRAMES) break;
  }
  return names;
}

function base(now: Date, platform: string, version: string) {
  return { at: hourOf(now), platform, version };
}

export function usageEvent(
  name: keyof typeof EVENTS,
  props: Record<string, unknown> | undefined,
  now: Date,
  platform: string,
  version: string,
): TelemetryEvent {
  return { name, props: cleanProps(name, props), ...base(now, platform, version) };
}

export function crashEvent(
  error: unknown,
  fatal: boolean,
  now: Date,
  platform: string,
  version: string,
): TelemetryEvent {
  const e = error instanceof Error ? error : new Error(String(error));
  return {
    name: 'crash',
    props: {
      // Error class names are code, not data; anything odd is reduced to a plain word.
      error: /^[A-Za-z]\w{0,40}$/.test(e.name) ? e.name : 'Error',
      message: scrub(e.message ?? ''),
      stack: stackNames(e.stack).join(' < '),
      fatal,
    },
    ...base(now, platform, version),
  };
}

/** Whether this event may be sent under the user's choices. */
export function allowed(ev: TelemetryEvent, t: Telemetry): boolean {
  return ev.name === 'crash' ? t.crashes : t.usage;
}

/** Adds to the waiting list, keeping only the newest events if the phone stays offline. */
export function enqueue(queue: TelemetryEvent[], ev: TelemetryEvent): TelemetryEvent[] {
  return [...queue, ev].slice(-MAX_QUEUE);
}

/** Usage events are dropped as soon as usage sharing is turned off; same for crashes. */
export function keepAllowed(queue: TelemetryEvent[], t: Telemetry): TelemetryEvent[] {
  return queue.filter((ev) => allowed(ev, t));
}

/** The settings default: both on, both easy to turn off in Settings → Privacy. */
export function telemetryOf(s: { shareUsage?: boolean; shareCrashes?: boolean }): Telemetry {
  return { usage: s.shareUsage ?? true, crashes: s.shareCrashes ?? true };
}
