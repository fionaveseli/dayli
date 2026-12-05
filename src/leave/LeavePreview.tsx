import { Ionicons } from '@expo/vector-icons';
import { View } from 'react-native';

import { Text } from '../components';
import { fmtT } from '../rules/format';
import { leaveState, type LeaveCountdown } from '../rules/leave';
import { radii, toneColors, useTheme } from '../theme';

/** The lock screen countdown at minute `now`, drawn the way the Live Activity lays it out. */
export function LeavePreview({ countdown: c, now }: { countdown: LeaveCountdown; now: number }) {
  const { colors } = useTheme();
  const t = toneColors(colors, c.tone);
  const s = leaveState(c, now);
  return (
    <View
      accessible
      accessibilityLabel={`${s.headline}. ${c.title}. ${c.sub}`}
      style={{
        maxWidth: 360,
        width: '100%',
        padding: 14,
        gap: 10,
        borderRadius: 22,
        backgroundColor: colors.card,
        borderWidth: 1,
        borderColor: colors.line,
      }}
    >
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <View
          style={{
            width: 26,
            height: 26,
            borderRadius: radii.pill,
            alignItems: 'center',
            justifyContent: 'center',
            backgroundColor: s.leaving ? colors.ink : t.bg,
          }}
        >
          <Ionicons name="walk-outline" size={15} color={s.leaving ? colors.paper : t.ink} />
        </View>
        <Text variant="label" style={{ flex: 1 }}>
          {s.title}
        </Text>
        <Text variant="small" tone="muted">
          Dayli
        </Text>
      </View>
      <Text variant="h1" style={{ fontVariant: ['tabular-nums'] }}>
        {s.headline}
      </Text>
      <Text variant="small" tone="muted" numberOfLines={2}>
        {c.sub}
      </Text>
      <View style={{ height: 6, borderRadius: radii.pill, backgroundColor: colors.line }}>
        <View
          style={{
            width: `${Math.round(s.progress * 100)}%`,
            height: '100%',
            borderRadius: radii.pill,
            backgroundColor: s.leaving ? colors.ink : t.ink,
          }}
        />
      </View>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
        <Text variant="small" tone="muted">
          {fmtT(c.showFrom)}
        </Text>
        <Text variant="small" tone="muted">
          Leave {fmtT(c.leaveAt)}
        </Text>
      </View>
    </View>
  );
}
