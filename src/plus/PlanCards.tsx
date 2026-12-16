import { Ionicons } from '@expo/vector-icons';
import { View } from 'react-native';

import { Button, Text } from '../components';
import { FREE_LIST, PLUS_LIST, PLUS_PRICE } from '../rules';
import { radii, useTheme } from '../theme';

function List({ items, color }: { items: string[]; color: string }) {
  return (
    <View style={{ gap: 7 }}>
      {items.map((x) => (
        <View key={x} style={{ flexDirection: 'row', gap: 8, alignItems: 'flex-start' }}>
          <Ionicons name="checkmark" size={16} color={color} style={{ marginTop: 2 }} />
          <Text variant="small" style={{ flex: 1, fontSize: 13.5, lineHeight: 19 }}>
            {x}
          </Text>
        </View>
      ))}
    </View>
  );
}

/** Settings → Subscription: the free plan and Dayli Plus side by side, as in the prototype. */
export function PlanCards({
  plus,
  status,
  onPlus,
}: {
  plus: boolean;
  status: string;
  onPlus?: () => void;
}) {
  const { colors: c } = useTheme();
  const card = { borderRadius: radii.lg, padding: 20, gap: 10, borderWidth: 1 } as const;
  return (
    <View style={{ gap: 12 }}>
      <View
        style={[card, { backgroundColor: c.card, borderColor: c.line }]}
        accessibilityLabel="Dayli Free"
      >
        <Text variant="h3">Dayli Free</Text>
        <Text variant="h1">€0</Text>
        <List items={FREE_LIST} color={c.sageInk} />
        {!plus ? (
          <Text variant="small" tone="muted">
            {status}
          </Text>
        ) : null}
      </View>
      <View
        style={[card, { backgroundColor: c.blush, borderColor: 'transparent' }]}
        accessibilityLabel="Dayli Plus"
      >
        <Text variant="h3">Dayli Plus</Text>
        <Text variant="h1">
          {PLUS_PRICE.label}{' '}
          <Text variant="small" tone="muted">
            / {PLUS_PRICE.per}
          </Text>
        </Text>
        <List items={PLUS_LIST} color={c.blushInk} />
        {plus ? (
          <Text variant="small" tone="ink2">
            {status}
          </Text>
        ) : (
          <Button label={`Try Plus free for ${PLUS_PRICE.trialDays} days`} onPress={onPlus} />
        )}
      </View>
    </View>
  );
}
