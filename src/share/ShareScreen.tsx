import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { ScrollView, Share as SystemShare, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Button, Card, Text } from '../components';
import { daysLabel, fmtT, showCode, whoLine, withLine } from '../rules';
import { usePlan } from '../store';
import { keyOf } from '../sync/dates';
import { Back, Field } from './parts';
import { useShares } from './ShareProvider';

/** Share one of my reminders: make an invite, send the code, see who's doing it today. */
export function ShareScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const plan = usePlan();
  const shares = useShares();
  const reminder = plan.reminders.find((r) => r.id === id);
  const share = shares.mine.find((s) => s.reminderId === id);
  const [name, setName] = useState(shares.myName);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const date = keyOf(new Date());
  const day = (new Date().getDay() + 6) % 7;
  const onToday = !!reminder?.days.includes(day);

  const run = async (fn: () => Promise<string | null | void>) => {
    setBusy(true);
    setNote('');
    const msg = await fn();
    setBusy(false);
    if (msg) setNote(msg);
  };
  const send = () =>
    share &&
    reminder &&
    SystemShare.share({
      message: `Join my Dayli reminder “${reminder.title}”: open Dayli, go to More → Shared reminders and enter ${showCode(share.code)}.`,
    }).catch(() => {});

  return (
    <SafeAreaView style={{ flex: 1 }}>
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ padding: 20, paddingBottom: 40, gap: 20 }}
      >
        <View style={{ gap: 6 }}>
          <Back />
          <Text variant="h1">Share a reminder</Text>
          <Text tone="muted">
            Both of you see it, either can say who’s doing it today, and a tick counts for both.
          </Text>
        </View>

        {!shares.on ? (
          <Card style={{ gap: 10 }}>
            <Text variant="h3">Sign in to share</Text>
            <Text tone="muted">
              Sharing goes through your account, so the other person sees it.
            </Text>
            <Button label="Sign in" onPress={() => router.push('/sign-in')} />
          </Card>
        ) : !reminder ? (
          <Card>
            <Text tone="muted">This reminder isn’t in your plan any more.</Text>
          </Card>
        ) : (
          <>
            <Card style={{ gap: 4 }}>
              <Text variant="h2">{reminder.title}</Text>
              <Text tone="muted">
                {reminder.place ? reminder.place.name : fmtT(reminder.time)} ·{' '}
                {daysLabel(reminder.days)}
              </Text>
            </Card>

            {!share ? (
              <Card style={{ gap: 14 }}>
                <Field
                  label="Your name"
                  hint="What they see, as in “From Ana”."
                  value={name}
                  onChangeText={setName}
                  placeholder="Ana"
                  autoCapitalize="words"
                />
                <Button
                  label="Make an invite"
                  block
                  disabled={busy || !name.trim()}
                  onPress={() => run(() => shares.invite(reminder.id, name))}
                />
              </Card>
            ) : !share.memberId ? (
              <Card style={{ gap: 12 }}>
                <Text variant="label" tone="ink2">
                  Invite code
                </Text>
                <Text
                  variant="h1"
                  accessibilityLabel={`Invite code ${[...share.code].join(' ')}`}
                  style={{ letterSpacing: 4 }}
                  selectable
                >
                  {showCode(share.code)}
                </Text>
                <Text tone="muted">
                  They open Dayli, go to More → Shared reminders and enter the code. It works once.
                </Text>
                <Button label="Send the code" block onPress={send} />
                <Button
                  label="Cancel the invite"
                  kind="ghost"
                  disabled={busy}
                  onPress={() => run(() => shares.end(share.id))}
                />
              </Card>
            ) : (
              <Card style={{ gap: 12 }}>
                <Text variant="h3">{withLine(share, 'owner')}</Text>
                {onToday && (
                  <>
                    <Text tone="muted" accessibilityLiveRegion="polite">
                      Today: {whoLine(share, date, 'owner')}
                    </Text>
                    {share.days[date]?.taken === 'owner' ? (
                      <Button
                        label={`Leave it to ${share.memberName || 'them'}`}
                        kind="secondary"
                        onPress={() => run(() => shares.take(share.id, false))}
                      />
                    ) : (
                      <Button
                        label="I’ll do it today"
                        onPress={() => run(() => shares.take(share.id, true))}
                      />
                    )}
                  </>
                )}
                <Button
                  label="Stop sharing"
                  kind="danger"
                  disabled={busy}
                  onPress={() => run(() => shares.end(share.id))}
                />
              </Card>
            )}

            {note ? (
              <Text variant="small" tone="muted" accessibilityLiveRegion="polite">
                {note}
              </Text>
            ) : null}
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}
