import { useEffect } from 'react';
import { AppState } from 'react-native';
import { usePlan } from '../store';
import { leaveAlertAvailable, publishLeave } from './bridge';
import { leavePayload } from './payload';

/** Check again each minute while the app is open, so a countdown starts when its window opens. */
const TICK = 60 * 1000;

/**
 * Keeps the lock screen leave countdown in step with the plan: starts it when a leave reminder is
 * close, updates it on a snooze, ends it when the reminder is ticked. Does nothing in Expo Go.
 */
export function LeaveSync() {
  const { ready, fixed, tasks, reminders, settings, autopilot } = usePlan();
  useEffect(() => {
    if (!ready || !leaveAlertAvailable) return;
    const run = () =>
      publishLeave(
        leavePayload({ fixed, tasks, reminders, settings, autopilot }, new Date()),
      ).catch(() => {});
    run();
    const timer = setInterval(run, TICK);
    const sub = AppState.addEventListener('change', (s) => s === 'active' && run());
    return () => {
      clearInterval(timer);
      sub.remove();
    };
  }, [ready, fixed, tasks, reminders, settings, autopilot]);
  return null;
}
