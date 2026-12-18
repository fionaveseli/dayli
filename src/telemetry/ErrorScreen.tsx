import type { ErrorBoundaryProps } from 'expo-router';
import { useEffect } from 'react';
import { View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Button, Text } from '../components';
import { ThemeProvider, useTheme } from '../theme';
import { reportCrash } from './telemetry';

function Screen({ error, retry }: ErrorBoundaryProps) {
  const { colors } = useTheme();
  useEffect(() => {
    reportCrash(error, false);
  }, [error]);
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.paper }}>
      <View style={{ flex: 1, justifyContent: 'center', padding: 24, gap: 14 }}>
        <Text variant="h1">Something went wrong</Text>
        <Text tone="ink2">
          Your plan is saved on this phone. Try again, and if it keeps happening, restart Dayli.
        </Text>
        <View style={{ alignItems: 'flex-start' }}>
          <Button label="Try again" onPress={retry} />
        </View>
      </View>
    </SafeAreaView>
  );
}

/** Shown when a screen fails to draw. Reports the crash (if allowed) and offers a retry. */
export function ErrorBoundary(props: ErrorBoundaryProps) {
  return (
    <ThemeProvider>
      <Screen {...props} />
    </ThemeProvider>
  );
}
