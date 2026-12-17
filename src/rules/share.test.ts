import {
  alertsMe,
  asReminder,
  cleanCode,
  makeCode,
  reconcile,
  shareIdOf,
  showCode,
  takeDay,
  tickDay,
  whoLine,
  withLine,
  type Share,
  type SharedWithMe,
} from './share';

const share: Share = {
  id: 's1',
  reminderId: 'r1',
  ownerName: 'Ana',
  memberName: 'Sam',
  memberId: 'u2',
  code: 'ABC234',
  days: {},
};

describe('invite codes', () => {
  it('makes six readable letters', () => {
    const c = makeCode(() => 0.5);
    expect(c).toHaveLength(6);
    expect(cleanCode(c)).toBe(c);
  });

  it('reads codes typed loosely', () => {
    expect(cleanCode(' abc-234 ')).toBe('ABC234');
    expect(cleanCode('abc 234')).toBe('ABC234');
    expect(cleanCode('ab')).toBeNull();
    expect(cleanCode('AB!234')).toBeNull();
  });

  it('shows a code in two halves', () => {
    expect(showCode('ABC234')).toBe('ABC-234');
  });
});

describe('who is doing it', () => {
  const d = '2026-12-17';

  it('waits for the other person to join', () => {
    expect(whoLine({ ...share, memberId: null }, d, 'owner')).toBe('Waiting for them to join');
    expect(withLine({ ...share, memberId: null }, 'owner')).toBe('Invite sent');
  });

  it('says nobody is on it yet', () => {
    expect(whoLine(share, d, 'owner')).toBe('Nobody’s on it yet');
  });

  it('names who is doing it, from each side', () => {
    const s = { ...share, days: { [d]: takeDay(undefined, 'member', true) } };
    expect(whoLine(s, d, 'member')).toBe('You’re doing it today');
    expect(whoLine(s, d, 'owner')).toBe('Sam is doing it today');
  });

  it('says who ticked it off', () => {
    const s = { ...share, days: { [d]: tickDay({ taken: 'member' }, 'owner', true) } };
    expect(whoLine(s, d, 'owner')).toBe('You ticked it off');
    expect(whoLine(s, d, 'member')).toBe('Ana ticked it off');
  });

  it('names who else is on it', () => {
    expect(withLine(share, 'owner')).toBe('Shared with Sam');
    expect(withLine(share, 'member')).toBe('From Ana');
  });

  it('lets go only of your own claim', () => {
    expect(takeDay({ taken: 'owner' }, 'member', false)).toEqual({ taken: 'owner' });
    expect(takeDay({ taken: 'member' }, 'member', false)).toEqual({});
    expect(takeDay({ taken: 'owner' }, 'member', true)).toEqual({ taken: 'member' });
  });

  it('does not alert you when the other person is doing it or it is done', () => {
    expect(alertsMe(share, d, 'member')).toBe(true);
    expect(alertsMe({ ...share, days: { [d]: { taken: 'owner' } } }, d, 'member')).toBe(false);
    expect(alertsMe({ ...share, days: { [d]: { taken: 'member' } } }, d, 'member')).toBe(true);
    expect(alertsMe({ ...share, days: { [d]: { done: 'owner' } } }, d, 'member')).toBe(false);
  });
});

describe('keeping the owner’s tick and the shared tick the same', () => {
  it('does nothing when they agree', () => {
    expect(reconcile(false, true, { done: 'owner' })).toBeNull();
    expect(reconcile(undefined, false, {})).toBeNull();
  });

  it('sends the owner’s own change', () => {
    expect(reconcile(false, true, {})).toBe('push-done');
    expect(reconcile(true, false, { done: 'member' })).toBe('push-undone');
  });

  it('brings in the other person’s change', () => {
    expect(reconcile(false, false, { done: 'member' })).toBe('pull-done');
    expect(reconcile(true, true, {})).toBe('pull-undone');
  });

  it('keeps a tick from either side when the app just opened', () => {
    expect(reconcile(undefined, true, {})).toBe('push-done');
    expect(reconcile(undefined, false, { done: 'member' })).toBe('pull-done');
  });
});

describe('a shared reminder in the member’s week', () => {
  const dates = [
    '2026-12-14',
    '2026-12-15',
    '2026-12-16',
    '2026-12-17',
    '2026-12-18',
    '2026-12-19',
    '2026-12-20',
  ];
  const s: SharedWithMe = {
    ...share,
    title: 'School pickup',
    cat: 'personal',
    weekdays: [0, 2, 3, 4],
    time: 15 * 60,
    lead: 15,
    leave: true,
    note: '',
    startsOn: '2026-12-16',
    endsOn: null,
    days: { '2026-12-17': { taken: 'owner' }, '2026-12-18': { done: 'owner' } },
  };

  it('keeps the days it is active and ticks the done ones', () => {
    const r = asReminder(s, dates);
    expect(r.id).toBe('share:s1');
    expect(shareIdOf(r.id)).toBe('s1');
    expect(r.days).toEqual([2, 3, 4]);
    expect(r.doneDays).toEqual([4]);
  });

  it('stays quiet on days the owner is doing it', () => {
    expect(asReminder(s, dates, true).doneDays).toEqual([3, 4]);
  });

  it('only reads its own ids', () => {
    expect(shareIdOf('r1')).toBeNull();
  });
});
