import { useEffect, useState } from 'react';
import { Animated, Pressable } from 'react-native';

import { haptics, reduceMotion } from '../feel';
import { hit, radii, useTheme } from '../theme';

type Props = { value: boolean; onChange: (value: boolean) => void; label?: string };

export function Toggle({ value, onChange, label }: Props) {
  const { colors: c } = useTheme();
  const [x] = useState(() => new Animated.Value(value ? 1 : 0));

  // The knob slides across; with reduced motion it just jumps.
  useEffect(() => {
    if (reduceMotion()) {
      x.setValue(value ? 1 : 0);
      return;
    }
    Animated.timing(x, { toValue: value ? 1 : 0, duration: 160, useNativeDriver: true }).start();
  }, [value, x]);

  return (
    <Pressable
      accessibilityRole="switch"
      accessibilityLabel={label}
      accessibilityState={{ checked: value }}
      onPress={() => {
        haptics.tick();
        onChange(!value);
      }}
      style={{ minHeight: hit, justifyContent: 'center' }}
    >
      <Animated.View
        style={{
          width: 46,
          height: 28,
          borderRadius: radii.pill,
          backgroundColor: value ? c.ink : c.line2,
          justifyContent: 'center',
        }}
      >
        <Animated.View
          style={{
            width: 22,
            height: 22,
            borderRadius: 11,
            backgroundColor: c.card,
            marginLeft: 3,
            transform: [
              { translateX: x.interpolate({ inputRange: [0, 1], outputRange: [0, 18] }) },
            ],
          }}
        />
      </Animated.View>
    </Pressable>
  );
}
