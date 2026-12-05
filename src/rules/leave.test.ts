import { SAMPLE_PLAN } from '../data/sample';
import type { PlanData } from '../data/types';
import { leaveCountdown, leaveState } from './leave';

const MON = 0;
const TUE = 1;

describe('leaveCountdown', () => {
  it('shows from two hours before the leave time until you need to be there', () => {
    expect(leaveCountdown(SAMPLE_PLAN, MON, 839)).toBeNull();
    const c = leaveCountdown(SAMPLE_PLAN, MON, 840);
    expect(c).toMatchObject({
      reminderId: 'm1',
      showFrom: 840,
      leaveAt: 960,
      endAt: 1020,
      soonTitle: 'Leave at 16:00',
      nowTitle: 'Time to leave',
      sub: 'Pick up the kids from school at 17:00 · School is 20 min from the office',
    });
    expect(leaveCountdown(SAMPLE_PLAN, MON, 1019)).not.toBeNull();
    expect(leaveCountdown(SAMPLE_PLAN, MON, 1020)).toBeNull();
  });

  it('ignores days without a leave reminder', () => {
    expect(leaveCountdown(SAMPLE_PLAN, TUE, 960)).toBeNull();
  });

  it('ends when the reminder is ticked', () => {
    const plan: PlanData = {
      ...SAMPLE_PLAN,
      reminders: SAMPLE_PLAN.reminders.map((r) => (r.id === 'm1' ? { ...r, doneDays: [0] } : r)),
    };
    expect(leaveCountdown(plan, MON, 900)).toBeNull();
  });

  it('follows a snooze', () => {
    const plan: PlanData = {
      ...SAMPLE_PLAN,
      reminders: SAMPLE_PLAN.reminders.map((r) =>
        r.id === 'm1' ? { ...r, snooze: { 0: 10 } } : r,
      ),
    };
    expect(leaveCountdown(plan, MON, 965)).toMatchObject({
      leaveAt: 970,
      soonTitle: 'Leave at 16:10',
    });
  });

  it('stays a short while when leaving is the reminder time itself', () => {
    const plan: PlanData = {
      ...SAMPLE_PLAN,
      reminders: [
        { ...SAMPLE_PLAN.reminders[0], id: 'x', time: 1080, lead: 0, note: '', days: [TUE] },
      ],
    };
    const c = leaveCountdown(plan, TUE, 1080);
    expect(c).toMatchObject({ leaveAt: 1080, endAt: 1095, sub: 'Pick up the kids from school' });
  });
});

describe('leaveState', () => {
  const c = leaveCountdown(SAMPLE_PLAN, MON, 900)!;
  it('counts down to the leave time', () => {
    expect(leaveState(c, 935)).toEqual({
      leaving: false,
      headline: 'Leave in 25 min',
      title: 'Leave at 16:00',
      progress: 95 / 120,
    });
    expect(leaveState(c, 840).headline).toBe('Leave in 2h');
  });

  it('says it is time once the leave time comes', () => {
    expect(leaveState(c, 960)).toMatchObject({
      leaving: true,
      headline: 'Time to leave',
      progress: 1,
    });
  });
});
