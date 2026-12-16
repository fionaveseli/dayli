import { FREE, canUse, hasPlus, subscriptionLine, trialDaysLeft } from './plus';

const today = '2026-12-16';

describe('Dayli Plus rules', () => {
  it('is on only while active and not past its end date', () => {
    expect(hasPlus(FREE, today)).toBe(false);
    expect(hasPlus({ active: true }, today)).toBe(true);
    expect(hasPlus({ active: true, expires: '2026-12-16' }, today)).toBe(true);
    expect(hasPlus({ active: true, expires: '2026-12-15' }, today)).toBe(false);
  });

  it('counts trial days and words the plan line', () => {
    const trial = { active: true, trial: true, expires: '2026-12-26' };
    expect(trialDaysLeft(trial, today)).toBe(10);
    expect(trialDaysLeft({ active: true }, today)).toBeNull();
    expect(subscriptionLine(FREE, today)).toBe('Your current plan: Dayli Free');
    expect(subscriptionLine(trial, today)).toBe('Plus trial: 10 days left');
    expect(subscriptionLine({ ...trial, expires: today }, today)).toBe('Plus trial ends today');
    expect(subscriptionLine({ active: true }, today)).toBe('You have Dayli Plus');
  });

  it('keeps one active chapter free and opens everything with Plus', () => {
    const past = { start: '2026-01-01', end: '2026-06-30' };
    const now = { start: '2026-12-01', end: '2027-03-01' };
    expect(canUse('chapters', { plus: false, chapters: [past], today })).toBe(true);
    expect(canUse('chapters', { plus: false, chapters: [past, now], today })).toBe(false);
    expect(canUse('voice', { plus: false, today })).toBe(false);
    expect(canUse('voice', { plus: true, today })).toBe(true);
    expect(canUse('chapters', { plus: true, chapters: [now, now], today })).toBe(true);
  });
});
