import AsyncStorage from '@react-native-async-storage/async-storage';
import Constants from 'expo-constants';
import { Platform } from 'react-native';

import {
  allowed,
  crashEvent,
  enqueue,
  keepAllowed,
  usageEvent,
  type EVENTS,
  type Telemetry,
  type TelemetryEvent,
} from '../rules/telemetry';
import { supabase } from '../sync/client';

export const QUEUE_KEY = 'dayli.telemetry.v1';
export const OPENED_KEY = 'dayli.telemetry.opened.v1';

const platform = Platform.OS;
const version = Constants.expoConfig?.version ?? '0';

// Until the plan has loaded, nothing is recorded: the user may have turned sharing off.
let choices: Telemetry = { usage: false, crashes: false };
let queue: TelemetryEvent[] = [];
let loaded: Promise<void> | null = null;
let sending = false;

function load() {
  loaded ??= AsyncStorage.getItem(QUEUE_KEY)
    .then((raw) => {
      const saved: TelemetryEvent[] = raw ? JSON.parse(raw) : [];
      queue = keepAllowed([...saved, ...queue], choices);
    })
    .catch(() => {});
  return loaded;
}

function save() {
  return AsyncStorage.setItem(QUEUE_KEY, JSON.stringify(queue)).catch(() => {});
}

function add(ev: TelemetryEvent) {
  if (!allowed(ev, choices)) return;
  queue = enqueue(queue, ev);
  void load().then(save);
}

/** Applies the user's choices; anything waiting that is no longer allowed is dropped. */
export function setTelemetry(t: Telemetry) {
  choices = t;
  queue = keepAllowed(queue, t);
  void load().then(save);
}

/** Counts one use of a feature. Only the properties listed in `EVENTS` are kept. */
export function track(name: keyof typeof EVENTS, props?: Record<string, unknown>) {
  add(usageEvent(name, props, new Date(), platform, version));
}

/** Records a crash, scrubbed of anything personal. */
export function reportCrash(error: unknown, fatal = false) {
  add(crashEvent(error, fatal, new Date(), platform, version));
}

/** Sends what is waiting. Without Supabase or a connection it stays on the phone for later. */
export async function flush() {
  if (!supabase || sending) return;
  await load();
  if (!queue.length) return;
  sending = true;
  const batch = queue;
  try {
    const { error } = await supabase.from('app_events').insert(
      batch.map((e) => ({
        name: e.name,
        props: e.props,
        at: e.at,
        platform: e.platform,
        version: e.version,
      })),
    );
    if (!error) {
      queue = queue.filter((e) => !batch.includes(e));
      await save();
    }
  } catch {
    // Offline: try again next time the app comes to the front.
  } finally {
    sending = false;
  }
}

/** Sends `app_open` at most once per local day, so daily use can be counted without an id. */
export async function openedToday(today: string) {
  const last = await AsyncStorage.getItem(OPENED_KEY).catch(() => null);
  if (last === today || !choices.usage) return;
  await AsyncStorage.setItem(OPENED_KEY, today).catch(() => {});
  track('app_open');
}

type Handler = (error: unknown, isFatal?: boolean) => void;
type Utils = { getGlobalHandler: () => Handler; setGlobalHandler: (h: Handler) => void };
let installed = false;

/** Catches errors nobody else caught, saves a report, then lets React Native handle them. */
export function installCrashHandler() {
  const utils = (globalThis as { ErrorUtils?: Utils }).ErrorUtils;
  if (installed || !utils) return;
  installed = true;
  const previous = utils.getGlobalHandler();
  utils.setGlobalHandler((error, isFatal) => {
    reportCrash(error, !!isFatal);
    previous(error, isFatal);
  });
}

/** For tests. */
export function resetTelemetry() {
  choices = { usage: false, crashes: false };
  queue = [];
  loaded = null;
  sending = false;
}

export function pending() {
  return queue;
}
