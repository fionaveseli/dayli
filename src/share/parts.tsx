import { useRouter } from 'expo-router';
import type { ComponentProps } from 'react';
import { Pressable, TextInput, View } from 'react-native';

import { Text } from '../components';
import { fonts, hit, radii, useTheme } from '../theme';

export function Back() {
  const router = useRouter();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Back"
      onPress={() => router.back()}
      style={{ minHeight: hit, justifyContent: 'center', alignSelf: 'flex-start' }}
    >
      <Text tone="muted">‹ Back</Text>
    </Pressable>
  );
}

export function Field({
  label,
  hint,
  ...props
}: ComponentProps<typeof TextInput> & { label: string; hint?: string }) {
  const { colors: c } = useTheme();
  return (
    <View style={{ gap: 6 }}>
      <Text variant="label" tone="ink2">
        {label}
      </Text>
      <TextInput
        accessibilityLabel={label}
        placeholderTextColor={c.faint}
        {...props}
        style={{
          minHeight: hit,
          borderWidth: 1,
          borderColor: c.line2,
          borderRadius: radii.md,
          backgroundColor: c.card,
          paddingHorizontal: 14,
          paddingVertical: 10,
          color: c.ink,
          fontFamily: fonts.ui,
          fontSize: 15,
        }}
      />
      {hint ? (
        <Text variant="small" tone="muted">
          {hint}
        </Text>
      ) : null}
    </View>
  );
}
