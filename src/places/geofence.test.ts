import type { Reminder } from '../data/types';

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
const geo = {
  started: false,
  regions: [] as unknown[],
  bg: true,
};
jest.mock('expo-location', () => ({
  getForegroundPermissionsAsync: jest.fn(async () => ({ granted: true })),
  getBackgroundPermissionsAsync: jest.fn(async () => ({ granted: geo.bg, canAskAgain: true })),
  hasStartedGeofencingAsync: jest.fn(async () => geo.started),
  startGeofencingAsync: jest.fn(async (_t: string, r: unknown[]) => {
    geo.started = true;
    geo.regions = r;
  }),
  stopGeofencingAsync: jest.fn(async () => {
    geo.started = false;
    geo.regions = [];
  }),
}));
const sent: { content: { title: string; body: string; data: unknown } }[] = [];
jest.mock('expo-notifications', () => ({
  scheduleNotificationAsync: jest.fn(async (n) => {
    sent.push(n);
    return 'id';
  }),
}));

// eslint-disable-next-line import/first
import { onPlaceEvent, syncGeofences } from './geofence';

const rem: Reminder = {
  id: 'p1',
  title: 'Call mum',
  days: [3],
  time: 1080,
  lead: 0,
  leave: false,
  note: '',
  cat: 'personal',
  doneDays: [],
  nag: false,
  place: { name: 'the office', on: 'leave', at: { lat: 1, lng: 2 } },
};
// Thursday 10 December 2026.
const thu = new Date(2026, 11, 10, 17, 30);

describe('place alerts on the phone', () => {
  it('watches nothing while place reminders are off', async () => {
    expect(await syncGeofences(false, [rem], thu)).toBe(0);
    expect(geo.started).toBe(false);
  });

  it('watches found places once on and allowed all the time', async () => {
    expect(await syncGeofences(true, [rem], thu)).toBe(1);
    expect(geo.regions).toEqual([
      expect.objectContaining({ identifier: 'p1', notifyOnExit: true }),
    ]);
  });

  it('stops watching without location all the time', async () => {
    geo.bg = false;
    expect(await syncGeofences(true, [rem], thu)).toBe(0);
    expect(geo.started).toBe(false);
    geo.bg = true;
  });

  it('alerts when you leave, once that day', async () => {
    await syncGeofences(true, [rem], thu);
    expect(await onPlaceEvent('p1', 'arrive', thu)).toBe(false);
    expect(await onPlaceEvent('p1', 'leave', thu)).toBe(true);
    expect(sent[0].content).toMatchObject({
      title: 'Leaving the office',
      body: 'Call mum.',
      data: { reminderId: 'p1', day: 3 },
    });
    expect(await onPlaceEvent('p1', 'leave', thu)).toBe(false);
    expect(sent).toHaveLength(1);
  });
});
