import { SAMPLE_PLAN } from '../data/sample';
import { blankForm, canSave, deleteTarget, formFor, saveForm } from './form';

const plan = SAMPLE_PLAN;

describe('editor form', () => {
  it('needs a title, and days for fixed and reminders', () => {
    const f = blankForm(plan);
    expect(canSave(f)).toBe(false);
    expect(canSave({ ...f, title: 'Call mum' })).toBe(true);
    expect(canSave({ ...f, title: 'Call mum', kind: 'fixed', days: [] })).toBe(false);
  });

  it('adds a flexible task', () => {
    const next = saveForm(plan, null, { ...blankForm(plan), title: ' Write ', dur: 45 });
    const t = next.tasks[next.tasks.length - 1];
    expect(t).toMatchObject({ title: 'Write', dur: 45, done: false, time: null });
  });

  it('edits in place and clears the clock when the day changes', () => {
    const t = plan.tasks.find((x) => x.time != null && x.day != null && x.day >= 0)!;
    const f = formFor(plan, { kind: 'flex', id: t.id });
    const same = saveForm(plan, { kind: 'flex', id: t.id }, { ...f, title: 'Renamed' });
    expect(same.tasks.find((x) => x.id === t.id)).toMatchObject({ title: 'Renamed', time: t.time });
    const moved = saveForm(plan, { kind: 'flex', id: t.id }, { ...f, day: (t.day! + 1) % 7 });
    expect(moved.tasks.find((x) => x.id === t.id)!.time).toBeNull();
  });

  it('switches type by replacing the original', () => {
    const t = plan.tasks[0];
    const f = { ...formFor(plan, { kind: 'flex', id: t.id }), kind: 'rem' as const, days: [2] };
    const next = saveForm(plan, { kind: 'flex', id: t.id }, f);
    expect(next.tasks.find((x) => x.id === t.id)).toBeUndefined();
    expect(next.reminders).toHaveLength(plan.reminders.length + 1);
    expect(next.reminders[next.reminders.length - 1]).toMatchObject({ title: t.title, days: [2] });
  });

  it('keeps a fixed block at least 15 minutes long', () => {
    const f = { ...blankForm(plan), kind: 'fixed' as const, title: 'Class', start: 600, end: 600 };
    const next = saveForm(plan, null, f);
    const x = next.fixed[next.fixed.length - 1];
    expect(x.end - x.start).toBe(15);
  });

  it('deletes', () => {
    const r = plan.reminders[0];
    const next = deleteTarget(plan, { kind: 'rem', id: r.id });
    expect(next.reminders.find((x) => x.id === r.id)).toBeUndefined();
  });

  it('keeps where a leave reminder goes, and drops it when it is not a leave', () => {
    const m = plan.reminders.find((r) => r.leave)!;
    const target = { kind: 'rem' as const, id: m.id };
    const f = formFor(plan, target);
    expect(f).toMatchObject({ to: '', from: '', mode: 'drive' });
    const next = saveForm(plan, target, { ...f, to: ' School ', from: '', mode: 'transit' });
    expect(next.reminders.find((x) => x.id === m.id)).toMatchObject({
      to: 'School',
      from: '',
      mode: 'transit',
    });
    const off = saveForm(next, target, { ...formFor(next, target), leave: false });
    expect(off.reminders.find((x) => x.id === m.id)).toMatchObject({ to: '', from: '' });
  });
});

describe('editor form, place reminders', () => {
  const base = {
    ...blankForm(plan),
    kind: 'rem' as const,
    title: 'Call mum',
    where: 'place' as const,
  };

  it('needs a place name or a position', () => {
    expect(canSave(base)).toBe(false);
    expect(canSave({ ...base, place: 'Office' })).toBe(true);
    expect(canSave({ ...base, placeAt: { lat: 1, lng: 2 }, placePinned: true })).toBe(true);
  });

  it('saves the place and drops the clock-only parts', () => {
    const next = saveForm(plan, null, {
      ...base,
      place: '',
      placeOn: 'arrive',
      placeAt: { lat: 1, lng: 2 },
      placePinned: true,
      leave: true,
      nag: true,
    });
    const r = next.reminders[next.reminders.length - 1];
    expect(r).toMatchObject({
      leave: false,
      nag: false,
      place: { name: 'this place', on: 'arrive', at: { lat: 1, lng: 2 }, pinned: true },
    });
    const back = formFor(next, { kind: 'rem', id: r.id });
    expect(back).toMatchObject({ where: 'place', placeOn: 'arrive', placePinned: true });
  });

  it('turns a place reminder back into a timed one', () => {
    const withPlace = saveForm(plan, null, { ...base, place: 'Office' });
    const id = withPlace.reminders[withPlace.reminders.length - 1].id;
    const timed = saveForm(
      withPlace,
      { kind: 'rem', id },
      {
        ...formFor(withPlace, { kind: 'rem', id }),
        where: 'time',
      },
    );
    expect(timed.reminders.find((r) => r.id === id)!.place).toBeUndefined();
  });
});
