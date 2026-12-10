import * as Location from 'expo-location';
import { SAMPLE_PLAN } from '../data/sample';
import type { Reminder } from '../data/types';
import { findTrip } from './journey';

jest.mock('expo-location', () => ({
  getForegroundPermissionsAsync: jest.fn(async () => ({ granted: false, status: 'denied' })),
  geocodeAsync: jest.fn(async (q: string) =>
    q === 'Office'
      ? [{ latitude: 42.6629, longitude: 21.1655 }]
      : q === 'School'
        ? [{ latitude: 42.6727, longitude: 21.1945 }]
        : [],
  ),
}));
// No Supabase project in tests, so no route service: the distance estimate is used.
jest.mock('../sync/client', () => ({ supabase: null }));

const pickup: Reminder = { ...SAMPLE_PLAN.reminders.find((r) => r.leave)!, to: 'School' };
const now = new Date('2026-12-07T12:00:00.000Z');

describe('findTrip', () => {
  it('estimates from the distance when no route service is set up', async () => {
    const trip = await findTrip({ ...pickup, from: 'Office' }, now, now);
    expect(trip).toEqual({
      min: 15,
      key: 'drive|office|school',
      at: now.toISOString(),
      live: false,
    });
  });

  it('needs location access to leave from where the phone is', async () => {
    expect(await findTrip({ ...pickup, from: '' }, now, now)).toBeNull();
    expect(Location.getForegroundPermissionsAsync).toHaveBeenCalled();
  });

  it('gives up when a place is not found', async () => {
    expect(await findTrip({ ...pickup, from: 'Office', to: 'Nowhere' }, now, now)).toBeNull();
  });
});
