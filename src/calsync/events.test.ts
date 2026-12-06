import type { DatedPlan } from '../sync/dated';
import { EMPTY_DATED } from '../sync/dated';
import { SAMPLE_PLAN } from '../data/sample';
import {
  eventsToFixed,
  isSynced,
  syncWindow,
  withCalendar,
  withoutCalendar,
  type CalEvent,
} from './events';

const at = (d: number, h: number, m = 0) => new Date(2026, 11, d, h, m);
const ev = (p: Partial<CalEvent>): CalEvent => ({
  id: 'e1',
  calendarId: 'c1',
  title: 'Dentist',
  location: 'Main St 4',
  start: at(8, 10),
  end: at(8, 11),
  allDay: false,
  ...p,
});
const CALS = [{ id: 'c1', title: 'Home' }];

describe('eventsToFixed', () => {
  it('makes a one-off fixed commitment on the event’s day', () => {
    const [f] = eventsToFixed([ev({})], CALS);
    expect(f).toMatchObject({
      title: 'Dentist',
      days: [1],
      start: 600,
      end: 660,
      where: 'Main St 4',
      startsOn: '2026-12-08',
      endsOn: '2026-12-08',
      from: 'Home',
    });
    expect(isSynced(f.id)).toBe(true);
  });

  it('leaves out all-day, free and cancelled events', () => {
    const out = eventsToFixed(
      [
        ev({ id: 'a', allDay: true }),
        ev({ id: 'b', availability: 'free' }),
        ev({ id: 'c', status: 'canceled' }),
        ev({ id: 'd', end: at(8, 9) }),
      ],
      CALS,
    );
    expect(out).toEqual([]);
  });

  it('splits an event over midnight', () => {
    const out = eventsToFixed([ev({ start: at(8, 22), end: at(9, 1, 30) })], CALS);
    expect(out.map((f) => [f.startsOn, f.start, f.end])).toEqual([
      ['2026-12-08', 1320, 1440],
      ['2026-12-09', 0, 90],
    ]);
  });

  it('keeps each occurrence of a repeating event', () => {
    const out = eventsToFixed(
      [ev({ start: at(8, 10), end: at(8, 11) }), ev({ start: at(15, 10), end: at(15, 11) })],
      CALS,
    );
    expect(out.map((f) => f.startsOn)).toEqual(['2026-12-08', '2026-12-15']);
  });

  it('guesses a category and names untitled events', () => {
    const [f] = eventsToFixed([ev({ title: '  ' })], [{ id: 'c1', title: 'Work' }]);
    expect(f.title).toBe('Busy');
    expect(eventsToFixed([ev({ title: 'Team meeting' })], CALS)[0].cat).toBe('work');
  });
});

describe('syncWindow', () => {
  it('starts on this Monday and covers five weeks', () => {
    const { from, to } = syncWindow(new Date(2026, 11, 10, 15));
    expect(from).toEqual(new Date(2026, 11, 7));
    expect(to).toEqual(new Date(2027, 0, 11));
  });
});

describe('withCalendar', () => {
  const plan: DatedPlan = {
    ...EMPTY_DATED,
    settings: SAMPLE_PLAN.settings,
    fixed: [
      {
        id: 'f1',
        title: 'Dentist',
        cat: 'personal',
        days: [1],
        start: 600,
        end: 660,
        where: '',
        startsOn: '2026-12-01',
        endsOn: null,
      },
    ],
  };

  it('adds events and takes them out again', () => {
    const synced = eventsToFixed(
      [ev({ title: 'Lunch with Sam', start: at(9, 12), end: at(9, 13) })],
      CALS,
    );
    const full = withCalendar(plan, synced);
    expect(full.fixed).toHaveLength(2);
    expect(withoutCalendar(full)).toEqual(plan);
  });

  it('does not show an event twice when the plan already has it', () => {
    const synced = eventsToFixed([ev({})], CALS);
    expect(withCalendar(plan, synced)).toBe(plan);
  });
});
