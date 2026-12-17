import { useRouter } from 'expo-router';
import { useState } from 'react';
import { ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Button, Card, Checkbox, Text } from '../components';
import { cleanCode, daysLabel, fmtT, whoLine, withLine, type SharedWithMe } from '../rules';
import { usePlan } from '../store';
import { keyOf } from '../sync/dates';
import { Back, Field } from './parts';
import { useShares } from './ShareProvider';

const activeToday = (s: SharedWithMe, date: string, day: number) =>
  s.weekdays.includes(day) && s.startsOn <= date && (s.endsOn == null || date <= s.endsOn);

/** Join with a code, and the reminders shared with me or by me. */
export function SharedScreen() {
  const router = useRouter();
  const plan = usePlan();
  const shares = useShares();
  const [code, setCode] = useState('');
  const [name, setName] = useState(shares.myName);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const date = keyOf(new Date());
  const day = (new Date().getDay() + 6) % 7;
  const clean = cleanCode(code);

  const join = async () => {
    if (!clean) return;
    setBusy(true);
    setNote('');
    const msg = await shares.join(clean, name);
    setBusy(false);
    if (msg) setNote(msg);
    else setCode('');
  };

  return (
    <SafeAreaView style={{ flex: 1 }}>
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ padding: 20, paddingBottom: 40, gap: 20 }}
      >
        <View style={{ gap: 6 }}>
          <Back />
          <Text variant="h1">Shared reminders</Text>
          <Text tone="muted">
            One reminder, two people. Say who’s doing it today; a tick counts for both.
          </Text>
        </View>

        {!shares.on ? (
          <Card style={{ gap: 10 }}>
            <Text variant="h3">Sign in to share</Text>
            <Text tone="muted">
              Shared reminders go through your account, so both phones see the same thing.
            </Text>
            <Button label="Sign in" onPress={() => router.push('/sign-in')} />
          </Card>
        ) : (
          <>
            <Card style={{ gap: 14 }}>
              <Text variant="h3">Join with a code</Text>
              <Field
                label="Code"
                value={code}
                onChangeText={setCode}
                placeholder="ABC-234"
                autoCapitalize="characters"
                autoCorrect={false}
                hint={code && !clean ? 'Six letters and numbers, like ABC-234.' : undefined}
              />
              <Field
                label="Your name"
                hint="What they see, as in “Sam is doing it today”."
                value={name}
                onChangeText={setName}
                placeholder="Sam"
                autoCapitalize="words"
              />
              <Button label="Join" block disabled={busy || !clean || !name.trim()} onPress={join} />
              {note ? (
                <Text variant="small" tone="muted" accessibilityLiveRegion="polite">
                  {note}
                </Text>
              ) : null}
            </Card>

            <View style={{ gap: 10 }}>
              <Text variant="h2">Shared with you</Text>
              {shares.withMe.length === 0 && (
                <Text tone="muted">Nothing yet. Ask for a code and enter it above.</Text>
              )}
              {shares.withMe.map((s) => {
                const today = activeToday(s, date, day);
                const d = s.days[date] ?? {};
                return (
                  <Card key={s.id} style={{ gap: 10 }}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                      {today && (
                        <Checkbox
                          checked={!!d.done}
                          onChange={() => void shares.tick(s.id, !d.done)}
                          label={`Done: ${s.title}`}
                        />
                      )}
                      <View style={{ flex: 1 }}>
                        <Text variant="h3">{s.title}</Text>
                        <Text variant="small" tone="muted">
                          {fmtT(s.time)} · {daysLabel(s.weekdays)} · {withLine(s, 'member')}
                        </Text>
                      </View>
                    </View>
                    {today && (
                      <>
                        <Text tone="ink2" accessibilityLiveRegion="polite">
                          Today: {whoLine(s, date, 'member')}
                        </Text>
                        {!d.done &&
                          (d.taken === 'member' ? (
                            <Button
                              label={`Leave it to ${s.ownerName || 'them'}`}
                              kind="secondary"
                              onPress={() => void shares.take(s.id, false)}
                            />
                          ) : (
                            <Button
                              label="I’ll do it today"
                              onPress={() => void shares.take(s.id, true)}
                            />
                          ))}
                      </>
                    )}
                    <Button label="Leave" kind="ghost" onPress={() => void shares.end(s.id)} />
                  </Card>
                );
              })}
            </View>

            <View style={{ gap: 10 }}>
              <Text variant="h2">You share</Text>
              {shares.mine.length === 0 && (
                <Text tone="muted">Open one of your reminders and tap Share with someone.</Text>
              )}
              {shares.mine.map((s) => {
                const r = plan.reminders.find((x) => x.id === s.reminderId);
                if (!r) return null;
                return (
                  <Card key={s.id} style={{ gap: 8 }}>
                    <Text variant="h3">{r.title}</Text>
                    <Text variant="small" tone="muted">
                      {withLine(s, 'owner')}
                      {r.days.includes(day) && s.memberId ? ` · ${whoLine(s, date, 'owner')}` : ''}
                    </Text>
                    <Button
                      label="Open"
                      kind="secondary"
                      onPress={() => router.push(`/share/${r.id}`)}
                    />
                  </Card>
                );
              })}
            </View>
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}
