import {
  OPENED_KEY,
  QUEUE_KEY,
  flush,
  openedToday,
  pending,
  reportCrash,
  resetTelemetry,
  setTelemetry,
  track,
} from './telemetry';

const mem: Record<string, string> = {};
jest.mock('@react-native-async-storage/async-storage', () => ({
  __esModule: true,
  default: {
    getItem: jest.fn(async (k: string) => mem[k] ?? null),
    setItem: jest.fn(async (k: string, v: string) => {
      mem[k] = v;
    }),
  },
}));
const mockInsert = jest.fn(async (_rows: unknown[]) => ({
  error: null as null | { message: string },
}));
jest.mock('../sync/client', () => ({ supabase: { from: () => ({ insert: mockInsert }) } }));

const tick = () => new Promise((r) => setTimeout(r, 0));

beforeEach(() => {
  for (const k of Object.keys(mem)) delete mem[k];
  mockInsert.mockClear();
  resetTelemetry();
});

describe('telemetry', () => {
  it('records nothing until the choices are known', async () => {
    track('task_done');
    await tick();
    expect(pending()).toEqual([]);
  });

  it('queues, saves and sends allowed events, then clears them', async () => {
    setTelemetry({ usage: true, crashes: true });
    track('item_added', { kind: 'flex', via: 'editor', title: 'Essay' });
    reportCrash(new Error('boom'));
    await tick();
    expect(JSON.parse(mem[QUEUE_KEY])).toHaveLength(2);
    await flush();
    const rows = mockInsert.mock.calls[0][0] as { name: string; props: object }[];
    expect(rows.map((r) => r.name)).toEqual(['item_added', 'crash']);
    expect(rows[0].props).toEqual({ kind: 'flex', via: 'editor' });
    expect(pending()).toEqual([]);
    expect(JSON.parse(mem[QUEUE_KEY])).toEqual([]);
  });

  it('keeps events when sending fails', async () => {
    setTelemetry({ usage: true, crashes: true });
    track('task_done');
    mockInsert.mockResolvedValueOnce({ error: { message: 'offline' } });
    await flush();
    expect(pending()).toHaveLength(1);
  });

  it('drops waiting usage events when usage sharing is turned off', async () => {
    setTelemetry({ usage: true, crashes: true });
    track('task_done');
    reportCrash(new Error('x'));
    setTelemetry({ usage: false, crashes: true });
    track('task_done');
    expect(pending().map((e) => e.name)).toEqual(['crash']);
  });

  it('counts an open once per day', async () => {
    setTelemetry({ usage: true, crashes: true });
    await openedToday('2026-12-18');
    await openedToday('2026-12-18');
    expect(pending().filter((e) => e.name === 'app_open')).toHaveLength(1);
    expect(mem[OPENED_KEY]).toBe('2026-12-18');
    await openedToday('2026-12-19');
    expect(pending().filter((e) => e.name === 'app_open')).toHaveLength(2);
  });
});
