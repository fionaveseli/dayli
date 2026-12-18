import * as Notifications from 'expo-notifications';
import { router } from 'expo-router';
import { useEffect, useMemo, useRef } from 'react';
import { AppState } from 'react-native';
import { usePlan } from '../store';
import { track } from '../telemetry';
import { shareIdOf } from '../rules';
import { useShares } from '../share/ShareProvider';
import { minutesOf } from './plan';
import {
  ACTION_APPROVE,
  ACTION_DONE,
  ACTION_SNOOZE,
  setupNotifications,
  syncNotifications,
} from './schedule';

/** Keeps device notifications in step with the plan and handles Done / Snooze taps. */
export function Notifier() {
  const store = usePlan();
  const {
    ready,
    reminders,
    settings,
    tasks,
    fixed,
    autopilot,
    snoozeReminder,
    markReminderDone,
    approvePlan,
  } = store;
  const shares = useShares();
  const tickShared = shares.tick;
  // Shared with me: alerts on my phone too, except on days the owner said they'd do it.
  const shared = useMemo(() => shares.sharedReminders(true), [shares]);
  const actions = useRef({ snoozeReminder, markReminderDone, approvePlan, tickShared });
  useEffect(() => {
    actions.current = { snoozeReminder, markReminderDone, approvePlan, tickShared };
  }, [snoozeReminder, markReminderDone, approvePlan, tickShared]);

  useEffect(() => {
    setupNotifications().catch(() => {});
    const sub = Notifications.addNotificationResponseReceivedListener((res) => {
      const data = res.notification.request.content.data as
        | { reminderId?: string; day?: number; planDate?: string; reset?: string; nudge?: string }
        | undefined;
      if (data?.nudge) {
        router.navigate('/');
        return;
      }
      if (data?.reset) {
        router.push('/reset');
        return;
      }
      if (data?.planDate) {
        if (res.actionIdentifier === ACTION_APPROVE) {
          actions.current.approvePlan(new Date());
          track('plan_approved', { via: 'notification' });
        }
        return;
      }
      if (!data?.reminderId || data.day === undefined) return;
      const shareId = shareIdOf(data.reminderId);
      if (shareId) {
        if (res.actionIdentifier === ACTION_DONE) void actions.current.tickShared(shareId, true);
        return;
      }
      if (res.actionIdentifier === ACTION_DONE) {
        actions.current.markReminderDone(data.reminderId, data.day);
      } else if (res.actionIdentifier === ACTION_SNOOZE) {
        actions.current.snoozeReminder(data.reminderId, data.day, minutesOf(new Date()));
      }
    });
    return () => sub.remove();
  }, []);

  useEffect(() => {
    if (!ready) return;
    const run = () =>
      syncNotifications({
        fixed,
        tasks,
        reminders: [...reminders, ...shared],
        settings,
        autopilot,
      }).catch(() => {});
    run();
    const sub = AppState.addEventListener('change', (s) => s === 'active' && run());
    return () => sub.remove();
  }, [ready, fixed, tasks, reminders, shared, settings, autopilot]);

  return null;
}
