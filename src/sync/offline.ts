import AsyncStorage from '@react-native-async-storage/async-storage';

import type { DatedPlan } from './dated';
import { diffRows, type Synced } from './engine';
import { rowKey, toRows, type Table } from './rows';

/**
 * What the server held the last time this phone matched it, kept on the phone so edits made
 * offline survive closing the app: next time, they are told apart from the server's own changes.
 */
const key = (userId: string) => `dayli.synced.${userId}`;

export async function loadSynced(userId: string): Promise<Synced | null> {
  try {
    const raw = await AsyncStorage.getItem(key(userId));
    return raw ? (JSON.parse(raw) as Synced) : null;
  } catch {
    return null;
  }
}

export async function saveSynced(userId: string, synced: Synced) {
  try {
    await AsyncStorage.setItem(key(userId), JSON.stringify(synced));
  } catch {
    // Not fatal: at worst the account wins on the next start, as it did before.
  }
}

/** Drop the copy kept for an account that no longer exists. */
export async function forgetSynced(userId: string) {
  await AsyncStorage.removeItem(key(userId)).catch(() => {});
}

const LISTS: [
  Exclude<keyof DatedPlan, 'settings' | 'settingsId' | 'settingsMeta' | 'autopilot'>,
  Table,
][] = [
  ['fixed', 'fixed_commitments'],
  ['reminders', 'reminders'],
  ['chapters', 'chapters'],
  ['goals', 'goals'],
  ['milestones', 'milestones'],
  ['tasks', 'tasks'],
];

/**
 * The account's plan with this phone's unsent edits laid on top: items added, changed or deleted
 * on the phone since it last matched the server (`synced`). Everything else comes from the server.
 * Changed items keep the `updated_at` they were read with, so if the server changed them too the
 * push is refused and the server's version wins, as with any other conflict.
 */
export function withPending(local: DatedPlan, remote: DatedPlan, synced: Synced): DatedPlan {
  const pending = diffRows(toRows(local), synced);
  const added = new Set(pending.add.map(rowKey));
  const changed = new Set(pending.change.map(rowKey));
  const removed = new Set(pending.remove);
  const settingsTouched = [...pending.add, ...pending.change].some((r) => r.table === 'settings');

  const out: DatedPlan = { ...remote };
  for (const [list, table] of LISTS) {
    type Item = { id: string };
    const mine = new Map((local[list] as Item[]).map((x) => [x.id, x]));
    const theirs = remote[list] as Item[];
    const ids = new Set(theirs.map((x) => x.id));
    const kept = theirs
      .filter((x) => !removed.has(`${table}:${x.id}`))
      .map((x) => (changed.has(`${table}:${x.id}`) ? (mine.get(x.id) ?? x) : x));
    const fresh = (local[list] as Item[]).filter(
      (x) => added.has(`${table}:${x.id}`) && !ids.has(x.id),
    );
    (out as Record<string, unknown>)[list] = [...kept, ...fresh];
  }
  if (settingsTouched) {
    out.settings = local.settings;
    out.autopilot = local.autopilot;
    // Write over the account's settings row rather than adding a second one.
    out.settingsId = remote.settingsId ?? local.settingsId;
    out.settingsMeta = local.settingsId ? local.settingsMeta : remote.settingsMeta;
  }
  return out;
}
