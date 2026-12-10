import { SAMPLE_PLAN } from '../data/sample';
import type { PlanData, Reminder } from '../data/types';
import {
  knownPlace,
  parsePlaceReminder,
  placeAlert,
  placeLine,
  placeRemOn,
  regionsFor,
  watchList,
} from './places';
import { remOn } from './rules';

const office = { lat: 41.33, lng: 19.82 };
const rem = (over: Partial<Reminder>): Reminder => ({
  id: 'p1',
  title: 'Call mum',
  days: [0, 2],
  time: 1080,
  lead: 0,
  leave: false,
  note: '',
  cat: 'personal',
  doneDays: [],
  nag: false,
  place: { name: 'the office', on: 'leave', at: office },
  ...over,
});
const planWith = (...rs: Reminder[]): PlanData => ({
  ...SAMPLE_PLAN,
  reminders: [...SAMPLE_PLAN.reminders, ...rs],
});

describe('parsePlaceReminder', () => {
  it('reads "when I leave … to …"', () => {
    expect(parsePlaceReminder('Remind me when I leave the office to call mum')).toEqual({
      title: 'Call mum',
      place: 'the office',
      on: 'leave',
    });
  });

  it('reads the reminder first, and arriving', () => {
    expect(parsePlaceReminder('remind me to stretch when I get to the gym.')).toEqual({
      title: 'Stretch',
      place: 'the gym',
      on: 'arrive',
    });
    expect(parsePlaceReminder('remind me to water the plants when I get home')).toMatchObject({
      place: 'home',
      on: 'arrive',
    });
    expect(parsePlaceReminder("remind me when I'm at the shop to buy milk")).toMatchObject({
      title: 'Buy milk',
      place: 'the shop',
    });
  });

  it('leaves timed reminders and plain text alone', () => {
    expect(parsePlaceReminder('remind me at 4 to call mum')).toBeNull();
    expect(parsePlaceReminder('Call the office')).toBeNull();
  });
});

describe('place reminders on a day', () => {
  it('are left out of the timed reminders and listed on their own days', () => {
    const plan = planWith(rem({ doneDays: [2] }));
    expect(remOn(plan, 0).some((r) => r.id === 'p1')).toBe(false);
    expect(placeRemOn(plan, 0)).toMatchObject([{ id: 'p1', done: false }]);
    expect(placeRemOn(plan, 2)[0].done).toBe(true);
    expect(placeRemOn(plan, 1)).toEqual([]);
  });

  it('say when they go off', () => {
    expect(placeLine({ name: 'the office', on: 'leave' })).toBe('When you leave the office');
    expect(placeLine({ name: 'the gym', on: 'arrive' })).toBe('When you get to the gym');
  });
});

describe('knownPlace', () => {
  it('finds a place another reminder already found, by name', () => {
    const rs = [rem({}), rem({ id: 'p2', place: { name: 'Office', on: 'arrive' } })];
    expect(knownPlace(rs, 'Office ')).toEqual(office);
    expect(knownPlace(rs, 'the office', 'p1')).toBeNull();
    expect(knownPlace(rs, 'Gym')).toBeNull();
  });
});

describe('regionsFor', () => {
  it('watches found places for the right crossing only', () => {
    const rs = [
      rem({}),
      rem({ id: 'p2', place: { name: 'Gym', on: 'arrive' } }),
      rem({ id: 'p3', place: { name: 'Gym', on: 'arrive', at: office } }),
      rem({ id: 'p4', place: undefined }),
    ];
    expect(regionsFor(rs)).toEqual([
      expect.objectContaining({ identifier: 'p1', notifyOnExit: true, notifyOnEnter: false }),
      expect.objectContaining({ identifier: 'p3', notifyOnExit: false, notifyOnEnter: true }),
    ]);
  });

  it('stays within the phone limit', () => {
    const rs = Array.from({ length: 25 }, (_, i) => rem({ id: `p${i}` }));
    expect(regionsFor(rs)).toHaveLength(20);
  });
});

describe('placeAlert', () => {
  const watch = watchList([rem({ note: 'Ask about Sunday' })], '2026-12-07');

  it('alerts on its own crossing, on its days', () => {
    expect(placeAlert(watch, 'p1', 'leave', 0, '2026-12-07', '2026-12-07')).toEqual({
      reminderId: 'p1',
      day: 0,
      title: 'Leaving the office',
      body: 'Call mum. Ask about Sunday.',
    });
    expect(placeAlert(watch, 'p1', 'arrive', 0, '2026-12-07', '2026-12-07')).toBeNull();
    expect(placeAlert(watch, 'p1', 'leave', 1, '2026-12-08', '2026-12-07')).toBeNull();
    expect(placeAlert(watch, 'nope', 'leave', 0, '2026-12-07', '2026-12-07')).toBeNull();
    expect(placeAlert(null, 'p1', 'leave', 0, '2026-12-07', '2026-12-07')).toBeNull();
  });

  it('goes off once a day, and not once ticked off', () => {
    expect(
      placeAlert(watch, 'p1', 'leave', 0, '2026-12-07', '2026-12-07', '2026-12-07'),
    ).toBeNull();
    const done = watchList([rem({ doneDays: [0] })], '2026-12-07');
    expect(placeAlert(done, 'p1', 'leave', 0, '2026-12-07', '2026-12-07')).toBeNull();
    // Ticked last week: this Monday it goes off again.
    expect(placeAlert(done, 'p1', 'leave', 0, '2026-12-14', '2026-12-14')).not.toBeNull();
  });
});
