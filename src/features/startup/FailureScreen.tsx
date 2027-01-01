import type { ErrorBoundaryProps } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { STRINGS } from '@/strings';
import { Backdrop } from '@/ui/Backdrop';
import { EmptyState } from '@/ui/EmptyState';
import { backdrops, colors } from '@/ui/theme';

type FailureScreenProps = { title: string; body: string; onRestart: () => void };

export function FailureScreen({ title, body, onRestart }: FailureScreenProps) {
  return (
    <View style={styles.screen}>
      <Backdrop halos={backdrops.player} />
      <EmptyState
        title={title}
        body={body}
        action={{ label: STRINGS.restart, onPress: onRestart }}
      />
    </View>
  );
}

/** Replaces a screen that crashed. The player lives outside the screens: the music goes on. */
export function ScreenErrorBoundary({ retry }: ErrorBoundaryProps) {
  const { screenTitle, screenBody } = STRINGS.failure;
  return <FailureScreen title={screenTitle} body={screenBody} onRestart={() => void retry()} />;
}

const styles = StyleSheet.create({
  screen: { flex: 1, justifyContent: 'center', backgroundColor: colors.smokeBottom },
});
