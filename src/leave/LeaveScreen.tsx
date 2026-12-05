import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Card, Text } from '../components';
import type { DayIndex, PlanData } from '../data/types';
import { DAYF, dayIndexOf, fmtD, leaveCountdown, LEAVE_SHOW_BEFORE, remOn } from '../rules';
import { usePlan } from '../store';
import { hit } from '../theme';
import { leaveAlertAvailable } from './bridge';
import { LeavePreview } from './LeavePreview';

/** Minutes before the leave time the example shows. */
const EXAMPLE_BEFORE = 25;

/** The countdown showing now, or the next leave reminder this week as an example. */
function pick(plan: PlanData, now: Date) {
  const today = dayIndexOf(now);
  const minute = now.getHours() * 60 + now.getMinutes();
  const live = leaveCountdown(plan, today, minute);
  if (live) return { countdown: live, at: minute, live: true, day: today };
  for (let i = 0; i < 7; i++) {
    const d = ((today + i) % 7) as DayIndex;
    const r = remOn(plan, d).find((x) => x.leave && !x.done && (i > 0 || x.at > minute));
    if (!r) continue;
    const at = r.at - EXAMPLE_BEFORE;
    const c = leaveCountdown(plan, d, at);
    if (c) return { countdown: c, at, live: false, day: d };
  }
  return null;
}

/** How the time-to-leave countdown looks on the lock screen. */
export function LeaveScreen({ now: fixedNow }: { now?: Date }) {
  const router = useRouter();
  const plan = usePlan();
  const [now] = useState(() => fixedNow ?? new Date());
  const shown = pick(plan, now);
  return (
    <SafeAreaView style={{ flex: 1 }}>
      <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: 40, gap: 20 }}>
        <View style={{ gap: 6 }}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Back"
            onPress={() => router.back()}
            style={{ minHeight: hit, justifyContent: 'center' }}
          >
            <Text tone="muted">‹ Back</Text>
          </Pressable>
          <Text variant="h1">Lock screen alert</Text>
          <Text tone="muted">
            {`When you need to leave, a countdown sits on your lock screen from ${fmtD(LEAVE_SHOW_BEFORE)} before. It goes away when you tick the reminder.`}
          </Text>
        </View>

        {shown ? (
          <View style={{ gap: 10 }}>
            <Text variant="h3">
              {shown.live
                ? 'Right now'
                : `${DAYF[shown.day]}, ${EXAMPLE_BEFORE} min before you leave`}
            </Text>
            <LeavePreview countdown={shown.countdown} now={shown.at} />
            <Text variant="h3" style={{ marginTop: 6 }}>
              At the leave time
            </Text>
            <LeavePreview countdown={shown.countdown} now={shown.countdown.leaveAt} />
          </View>
        ) : (
          <Card style={{ gap: 6 }}>
            <Text variant="h3">No leave reminders this week</Text>
            <Text tone="muted">
              Turn on &quot;I need to leave for this&quot; on a reminder and its countdown shows up
              here.
            </Text>
          </Card>
        )}

        <Card style={{ gap: 6 }}>
          <Text variant="h3">On your phone</Text>
          <Text tone="muted">
            {leaveAlertAvailable
              ? 'Open Dayli once on the day and the countdown starts by itself when it is time.'
              : 'The lock screen countdown comes with the installed app. In Expo Go this is a preview of what it will show.'}
          </Text>
        </Card>
      </ScrollView>
    </SafeAreaView>
  );
}
