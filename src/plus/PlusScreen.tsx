import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Button, Card, Text } from '../components';
import { PLUS_PRICE, subscriptionLine } from '../rules';
import { hit } from '../theme';
import { PlanCards } from './PlanCards';
import { purchasesAvailable, restorePurchases, startPlus, type BuyResult } from './purchases';
import { usePlus } from './usePlus';

/** The paywall: what Plus adds, the trial, and restore. The free plan stays fully usable. */
export function PlusScreen() {
  const router = useRouter();
  const { entitlement, setEntitlement, today, plus } = usePlus();
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const run = async (fn: () => Promise<BuyResult>) => {
    setBusy(true);
    setNote('');
    const r = await fn().catch(() => ({
      ok: false as const,
      reason: 'Something went wrong. Try again.',
    }));
    setBusy(false);
    if (r.ok) setEntitlement(r.entitlement);
    else setNote(r.reason);
  };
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
          <Text variant="h1">Dayli Plus</Text>
          <Text tone="muted">
            Your day plan stays free. Plus adds the extras for planning further ahead.
          </Text>
        </View>

        <PlanCards
          plus={plus}
          status={subscriptionLine(entitlement, today)}
          onPlus={busy ? undefined : () => run(startPlus)}
        />

        {note ? (
          <Text variant="small" tone="muted" accessibilityLiveRegion="polite">
            {note}
          </Text>
        ) : null}

        <Card style={{ gap: 6 }}>
          <Text variant="h3">How the trial works</Text>
          <Text tone="muted">
            {`${PLUS_PRICE.trialDays} days free, then ${PLUS_PRICE.label} a ${PLUS_PRICE.per}. Cancel any time in your phone’s subscriptions before the trial ends and you won’t be charged.`}
          </Text>
          {!purchasesAvailable ? (
            <Text variant="small" tone="muted">
              Purchases aren’t switched on yet, so every feature is open for now.
            </Text>
          ) : null}
        </Card>

        <Button
          label="Restore purchases"
          kind="ghost"
          disabled={busy}
          onPress={() => run(restorePurchases)}
        />
      </ScrollView>
    </SafeAreaView>
  );
}
