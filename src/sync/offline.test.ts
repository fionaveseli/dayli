import type { SupabaseClient } from '@supabase/supabase-js';

import { SAMPLE_PLAN } from '../data/sample';
import { migrateWeekPlan, type DatedPlan } from './dated';
import { diffRows, partialOf, pushChanges, snapshot } from './engine';
import { loadSynced, saveSynced, withPending } from './offline';
import { toRows } from './rows';

const store: Record<string, string> = {};
jest.mock('@react-native-async-storage/async-storage', () => ({
  __esModule: true,
  default: {
    getItem: jest.fn(async (k: string) => store[k] ?? null),
    setItem: jest.fn(async (k: string, v: string) => {
      store[k] = v;
    }),
  },
}));

const MON = '2026-11-02';
const META = { userId: 'u1', createdAt: 't0', updatedAt: 't0' };

/** The sample plan as if it had been synced: every row known to the server. */
function syncedPlan(): DatedPlan {
  const d = migrateWeekPlan(SAMPLE_PLAN, MON);
  return {
    ...d,
    settingsId: 's1',
    settingsMeta: META,
    fixed: d.fixed.map((x) => ({ ...x, ...META })),
    tasks: d.tasks.map((x) => ({ ...x, ...META })),
    reminders: d.reminders.map((x) => ({ ...x, ...META })),
  };
}

describe('offline edits', () => {
  it('keeps what the phone changed while offline and takes the rest from the account', () => {
    const base = syncedPlan();
    const saved = snapshot(toRows(base));
    const [a, b, c] = base.tasks;

    // On the phone, offline: rename a, delete b, add a new one.
    const local: DatedPlan = {
      ...base,
      tasks: [
        ...base.tasks
          .filter((t) => t.id !== b.id)
          .map((t) => (t.id === a.id ? { ...t, title: 'Renamed on the phone' } : t)),
        {
          ...a,
          id: 'new1',
          title: 'Added offline',
          userId: undefined,
          createdAt: undefined,
          updatedAt: undefined,
        },
      ],
    };
    // Meanwhile, on another phone: rename c.
    const remote: DatedPlan = {
      ...base,
      tasks: base.tasks.map((t) =>
        t.id === c.id ? { ...t, title: 'Renamed elsewhere', updatedAt: 't1' } : t,
      ),
    };

    const out = withPending(local, remote, saved);
    const byId = new Map(out.tasks.map((t) => [t.id, t]));
    expect(byId.get(a.id)?.title).toBe('Renamed on the phone');
    expect(byId.get(a.id)?.updatedAt).toBe('t0');
    expect(byId.has(b.id)).toBe(false);
    expect(byId.get('new1')?.title).toBe('Added offline');
    expect(byId.get(c.id)?.title).toBe('Renamed elsewhere');

    // Exactly the phone's three edits are left to send.
    const todo = diffRows(toRows(out), snapshot(toRows(remote)));
    expect(todo.add.map((r) => r.id)).toEqual(['new1']);
    expect(todo.change.map((r) => r.id)).toEqual([a.id]);
    expect(todo.remove).toEqual([`tasks:${b.id}`]);
  });

  it('takes the account as it is when nothing was changed offline', () => {
    const base = syncedPlan();
    const remote = { ...base, tasks: base.tasks.slice(1) };
    expect(withPending(base, remote, snapshot(toRows(base)))).toEqual(remote);
  });

  it('keeps settings changed offline on the account’s settings row', () => {
    const base = syncedPlan();
    const local = { ...base, settings: { ...base.settings, buffer: 99 } };
    const out = withPending(local, base, snapshot(toRows(base)));
    expect(out.settings.buffer).toBe(99);
    expect(out.settingsId).toBe('s1');
  });
});

it('remembers what the account held, per person, across app starts', async () => {
  await saveSynced('u1', { 'tasks:a': '{}' });
  expect(await loadSynced('u1')).toEqual({ 'tasks:a': '{}' });
  expect(await loadSynced('u2')).toBeNull();
});

describe('a push that drops partway', () => {
  it('reports what got through so it is not sent twice', async () => {
    const base = syncedPlan();
    const rows = toRows({
      ...base,
      tasks: [
        ...base.tasks,
        {
          ...base.tasks[0],
          id: 'n1',
          userId: undefined,
          createdAt: undefined,
          updatedAt: undefined,
        },
        {
          ...base.tasks[0],
          id: 'n2',
          userId: undefined,
          createdAt: undefined,
          updatedAt: undefined,
        },
      ],
    });
    const changes = diffRows(rows, snapshot(toRows(base)));
    expect(changes.add.map((r) => r.id)).toEqual(['n1', 'n2']);

    let calls = 0;
    const client = {
      from: () => ({
        insert: (row: { id: string }) => ({
          select: () => ({
            single: async () => {
              calls += 1;
              if (calls > 1) return { data: null, error: new Error('Network request failed') };
              return {
                data: { ...row, user_id: 'u1', created_at: 't2', updated_at: 't2' },
                error: null,
              };
            },
          }),
        }),
      }),
    } as unknown as SupabaseClient;

    const err = await pushChanges(client, 'u1', changes, snapshot(toRows(base))).catch(
      (e: unknown) => e,
    );
    const got = partialOf(err);
    expect(got?.synced['tasks:n1']).toBeDefined();
    expect(got?.synced['tasks:n2']).toBeUndefined();
    expect(got?.metas.get('tasks:n1')?.updatedAt).toBe('t2');
  });
});
