import { StyleSheet, View } from 'react-native';

import type { CatalogProblem } from '@/domain/catalog';
import { useScreenMoves } from '@/features/navigation/useScreenMoves';
import { STRINGS, describeCatalogProblem } from '@/strings';
import { EmptyState } from '@/ui/EmptyState';

type CatalogFailureProps = { problem: CatalogProblem; onRetry: () => void };

/** Why nothing came from the catalogue, and what can be done. */
export function CatalogFailure({ problem, onRetry }: CatalogFailureProps) {
  const { switchTo } = useScreenMoves();
  const canRetry = problem.code === 'OFFLINE' || problem.code === 'NOT_RESPONDING';
  return (
    <View style={styles.message} accessibilityLiveRegion="polite">
      <EmptyState
        title={describeCatalogProblem(problem)}
        action={canRetry ? { label: STRINGS.retry, onPress: onRetry } : undefined}
        otherAction={
          problem.code === 'OFFLINE'
            ? { label: STRINGS.catalog.openLibrary, onPress: () => switchTo('/') }
            : undefined
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  message: { paddingVertical: 40 },
});
