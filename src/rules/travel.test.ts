import { SAMPLE_PLAN } from '../data/sample';
import type { Reminder } from '../data/types';
import { cutFixed, fixedOn, remOn } from './rules';
import {
  READY_MIN,
  estimateMin,
  journeyOf,
  kmBetween,
  leadOf,
  tripKey,
  tripLine,
  tripStale,
} from './travel';

const pickup = SAMPLE_PLAN.reminders.find((r) => r.id === 'm1')!; // leave, 17:00, 60 min before
const withTo: Reminder = { ...pickup, to: 'Lincoln School', from: 'Office', mode: 'drive' };
const trip = (min: number, r: Reminder = withTo, at = '2026-12-07T08:00:00.000Z') => ({
  min,
  key: tripKey(r),
  at,
  live: true,
});

describe('travel time', () => {
  it('keeps the set lead until the journey is known', () => {
    expect(leadOf(pickup)).toBe(60);
    expect(leadOf(withTo)).toBe(60);
    expect(tripLine(withTo)).toBeNull();
  });

  it('leaves the journey time plus a moment to get ready before', () => {
    const r = { ...withTo, trip: trip(25) };
    expect(leadOf(r)).toBe(25 + READY_MIN);
    expect(tripLine(r)).toBe('25 min by car');
    expect(tripLine({ ...r, mode: 'walk', trip: trip(25, { ...r, mode: 'walk' }) })).toBe(
      '25 min on foot',
    );
  });

  it('ignores a journey worked out for another place or mode', () => {
    const r = { ...withTo, trip: trip(25) };
    expect(journeyOf({ ...r, to: 'The gym' })).toBeNull();
    expect(journeyOf({ ...r, mode: 'transit' })).toBeNull();
    expect(journeyOf({ ...r, leave: false })).toBeNull();
    // Case and spacing don't make a different trip.
    expect(journeyOf({ ...r, to: '  lincoln   SCHOOL ' })).not.toBeNull();
  });

  it('moves the alert and where work ends with the journey', () => {
    const S = { ...SAMPLE_PLAN, reminders: [{ ...withTo, trip: trip(20) }] };
    const [r] = remOn(S, 0);
    expect(r.at).toBe(1020 - 25);
    const work = cutFixed(fixedOn(S.fixed, 0), remOn(S, 0)).find((f) => f.title === 'Work')!;
    expect(work.end).toBe(995);
  });

  it('works the journey out again when it changed, or on the day after a while', () => {
    const now = new Date('2026-12-07T12:00:00.000Z');
    expect(tripStale(pickup, now, 0)).toBe(false); // no destination: nothing to work out
    expect(tripStale(withTo, now, 0)).toBe(true);
    const fresh = { ...withTo, trip: trip(25, withTo, '2026-12-07T11:00:00.000Z') };
    expect(tripStale(fresh, now, 0)).toBe(false);
    const old = { ...withTo, trip: trip(25, withTo, '2026-12-07T06:00:00.000Z') };
    expect(tripStale(old, now, 0)).toBe(true);
    // Not today or tomorrow (Mon and Wed reminder, today is Thursday): keep the old one.
    expect(tripStale(old, now, 3)).toBe(false);
    expect(tripStale({ ...old, to: 'Elsewhere' }, now, 3)).toBe(true);
  });

  it('estimates a journey from the distance', () => {
    const km = kmBetween({ lat: 42.6629, lng: 21.1655 }, { lat: 42.6727, lng: 21.1945 });
    expect(km).toBeGreaterThan(2.3);
    expect(km).toBeLessThan(2.8);
    expect(estimateMin(km, 'drive')).toBe(15);
    expect(estimateMin(km, 'walk')).toBe(45);
    expect(estimateMin(0, 'cycle')).toBe(5);
  });
});
