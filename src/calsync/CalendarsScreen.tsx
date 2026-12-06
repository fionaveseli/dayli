import { useRouter } from 'expo-router';
import { Linking, ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Button, Card, Text, Toggle } from '../components';
import { fmtT } from '../rules';
import { useCalendarSync } from './CalendarSync';
import { SYNC_WEEKS } from './events';

const lastRead = (at: string | null) => {
  if (!at) return '';
  const d = new Date(at);
  return `Last read at ${fmtT(d.getHours() * 60 + d.getMinutes())}.`;
};

/** Choose which calendars on the phone Dayli plans around. */
export function CalendarsScreen() {
  const router = useRouter();
  const cal = useCalendarSync();
  const n = cal.events.length;
  return (
    <SafeAreaView style={{ flex: 1 }}>
      <ScrollView contentContainerStyle={{ padding: 20, gap: 14 }}>
        <View
          style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}
        >
          <Text variant="h1">Calendar sync</Text>
          <Button label="Done" kind="secondary" onPress={() => router.back()} />
        </View>
        <Text tone="ink2">
          Dayli reads the calendars on this phone, Apple and Google alike, and plans around their
          events as fixed commitments. It never changes them.
        </Text>
        <Card>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
            <View style={{ flex: 1, gap: 2 }}>
              <Text variant="h3">Read my calendars</Text>
              <Text variant="small" tone="muted">
                The next {SYNC_WEEKS} weeks. All-day and “free” events are left out.
              </Text>
            </View>
            <Toggle value={cal.on} onChange={cal.setOn} label="Read my calendars" />
          </View>
        </Card>

        {cal.on && cal.access === 'denied' && (
          <Card style={{ gap: 10 }}>
            <Text variant="h3">Dayli can’t see your calendars</Text>
            <Text tone="muted">Allow calendar access for Dayli in the phone’s settings.</Text>
            <Button label="Open settings" kind="secondary" onPress={() => Linking.openSettings()} />
          </Card>
        )}

        {cal.on && cal.access === 'granted' && (
          <>
            <Text variant="small" tone="muted" accessibilityLiveRegion="polite">
              {cal.busy
                ? 'Reading your calendars…'
                : `${n === 1 ? '1 event' : `${n} events`} in your plan. ${lastRead(cal.at)}`}
            </Text>
            {cal.calendars.length === 0 ? (
              <Card>
                <Text tone="muted">
                  No calendars on this phone yet. To bring in Google Calendar, add your Google
                  account in the phone’s settings and turn on Calendars.
                </Text>
              </Card>
            ) : (
              <Card style={{ gap: 4 }}>
                {cal.calendars.map((c) => (
                  <View
                    key={c.id}
                    style={{ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 44 }}
                  >
                    <View
                      style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: c.color }}
                    />
                    <View style={{ flex: 1 }}>
                      <Text>{c.title}</Text>
                      {!!c.account && (
                        <Text variant="small" tone="muted">
                          {c.account}
                        </Text>
                      )}
                    </View>
                    <Toggle
                      value={!cal.off.includes(c.id)}
                      onChange={(v) => cal.setCalendar(c.id, v)}
                      label={c.title}
                    />
                  </View>
                ))}
              </Card>
            )}
            <Button label="Read again" kind="secondary" onPress={cal.refresh} />
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}
