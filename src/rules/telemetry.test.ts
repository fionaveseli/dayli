import {
  MAX_QUEUE,
  allowed,
  cleanProps,
  crashEvent,
  enqueue,
  hourOf,
  keepAllowed,
  scrub,
  stackNames,
  telemetryOf,
  usageEvent,
} from './telemetry';

const now = new Date('2026-12-18T09:47:12.345Z');

describe('telemetry rules', () => {
  it('rounds time down to the hour', () => {
    expect(hourOf(now)).toBe('2026-12-18T09:00:00.000Z');
  });

  it('keeps only allowed properties and values', () => {
    expect(
      cleanProps('item_added', { kind: 'rem', via: 'quickadd', title: 'Call mum', extra: 1 }),
    ).toEqual({ kind: 'rem', via: 'quickadd' });
    expect(cleanProps('item_added', { kind: 'Call mum at 4' })).toEqual({});
    expect(cleanProps('task_done', { title: 'Essay' })).toEqual({});
  });

  it('scrubs emails, links, numbers and quoted text from messages', () => {
    const m = scrub(
      'Failed for ana@example.com at https://x.supabase.co/rest?id=5 with "Dentist" and 42 tasks',
    );
    expect(m).not.toMatch(/ana|example|supabase|Dentist|42|5/);
    expect(m).toBe('Failed for ‹email› at ‹link› with ‹text› and # tasks');
    expect(scrub('x'.repeat(500))).toHaveLength(200);
  });

  it('keeps only function names from a stack', () => {
    const v8 = 'Error: boom\n    at saveForm (/app/src/editor/form.ts:12:3)\n    at /anon.js:1:1';
    expect(stackNames(v8)).toEqual(['saveForm']);
    const hermes = 'save@http://192.168.1.4:8081/index.bundle:123:45\nanonymous@:1:1';
    expect(stackNames(hermes)).toEqual(['save', 'anonymous']);
    expect(stackNames(undefined)).toEqual([]);
  });

  it('builds a crash event with nothing personal in it', () => {
    const e = new TypeError('Cannot read "Pick up Mia" of undefined');
    const ev = crashEvent(e, true, now, 'ios', '0.1.0');
    expect(ev).toMatchObject({
      name: 'crash',
      at: '2026-12-18T09:00:00.000Z',
      platform: 'ios',
      version: '0.1.0',
      props: { error: 'TypeError', message: 'Cannot read ‹text› of undefined', fatal: true },
    });
    expect(JSON.stringify(ev)).not.toContain('Mia');
    expect(crashEvent('weird', false, now, 'ios', '1').props.message).toBe('weird');
    const odd = Object.assign(new Error('x'), { name: 'ana@example.com' });
    expect(crashEvent(odd, false, now, 'ios', '1').props.error).toBe('Error');
  });

  it('follows the user’s choices, on by default', () => {
    const t = telemetryOf({});
    expect(t).toEqual({ usage: true, crashes: true });
    const use = usageEvent('app_open', undefined, now, 'android', '1');
    const crash = crashEvent(new Error('x'), false, now, 'android', '1');
    const noUsage = telemetryOf({ shareUsage: false });
    expect(allowed(use, noUsage)).toBe(false);
    expect(allowed(crash, noUsage)).toBe(true);
    expect(keepAllowed([use, crash], telemetryOf({ shareCrashes: false }))).toEqual([use]);
  });

  it('keeps only the newest events while offline', () => {
    const ev = usageEvent('task_done', {}, now, 'ios', '1');
    let q = [] as ReturnType<typeof enqueue>;
    for (let i = 0; i < MAX_QUEUE + 5; i++) q = enqueue(q, ev);
    expect(q).toHaveLength(MAX_QUEUE);
  });
});
