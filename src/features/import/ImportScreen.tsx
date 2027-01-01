import { useRouter } from 'expo-router';
import { useEffect } from 'react';
import { ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import {
  addedFiles,
  hasTooLargeFile,
  rejectedFiles,
  type ImportProgress,
  type ImportReport,
} from '@/domain/importReport';
import { CategoryPills } from '@/features/categories/CategoryPills';
import { STRINGS } from '@/strings';
import { Backdrop } from '@/ui/Backdrop';
import { Button } from '@/ui/Button';
import { CountTile } from '@/ui/CountTile';
import { LinearDial } from '@/ui/Dial';
import { backdrops, colors, spacing, textStyles, tiles } from '@/ui/theme';

import { LimitChoice } from './LimitChoice';
import { RejectedFiles } from './RejectedFiles';
import { useImportState } from './useImport';

export function ImportScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const state = useImportState();
  const goBackToLibrary = () => router.dismissTo('/');

  useEffect(() => {
    if (state.status === 'idle') router.dismissTo('/');
  }, [state.status, router]);

  return (
    <View style={styles.screen}>
      <Backdrop halos={backdrops.importReport} />
      <ScrollView
        contentContainerStyle={[
          styles.content,
          { paddingTop: insets.top + 16, paddingBottom: insets.bottom + 26 },
        ]}
      >
        {state.status === 'running' && <RunningImport progress={state.progress} />}
        {state.status === 'done' && (
          <FinishedImport report={state.report} onFinish={goBackToLibrary} />
        )}
      </ScrollView>
    </View>
  );
}

function RunningImport({ progress: { doneCount, totalCount } }: { progress: ImportProgress }) {
  const { width } = useWindowDimensions();
  const progressText = STRINGS.importReport.progress(doneCount, totalCount);
  return (
    <>
      <Text accessibilityRole="header" style={styles.title}>
        {STRINGS.importReport.runningTitle}
      </Text>
      <LinearDial fraction={doneCount / totalCount} width={width - 2 * spacing.screen} />
      <Text accessibilityLiveRegion="polite" style={styles.progress}>
        {progressText}
      </Text>
      <Text style={styles.note}>{STRINGS.importReport.keepOpen}</Text>
    </>
  );
}

function FinishedImport({ report, onFinish }: { report: ImportReport; onFinish: () => void }) {
  const added = addedFiles(report);
  const rejected = rejectedFiles(report);
  const freeableBytes = added.reduce((total, { sizeBytes }) => total + sizeBytes, 0);
  const { doneTitle, addedLabel, fileUnder, rejectedLabel, originalsKept, finish } =
    STRINGS.importReport;
  return (
    <>
      <Text accessibilityRole="header" style={styles.title}>
        {doneTitle}
      </Text>
      <View style={styles.tiles}>
        <CountTile count={added.length} label={addedLabel(added.length)} tile={tiles.green} />
        <CountTile
          count={rejected.length}
          label={rejectedLabel(rejected.length)}
          tile={tiles.orange}
        />
      </View>
      {added.length > 0 && (
        <CategoryPills
          heading={fileUnder(added.length)}
          trackIds={added.map(({ trackId }) => trackId)}
        />
      )}
      {rejected.length > 0 && <RejectedFiles files={rejected} />}
      {hasTooLargeFile(report) && <LimitChoice />}
      <View style={styles.footer}>
        {added.length > 0 && <Text style={styles.note}>{originalsKept(freeableBytes)}</Text>}
        <Button label={finish} onPress={onFinish} style={styles.finish} />
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.smokeBottom },
  content: { flexGrow: 1, paddingHorizontal: spacing.screen, gap: 22 },
  title: { ...textStyles.screenTitle, color: colors.white },
  progress: { ...textStyles.sectionTitle, color: colors.white, textAlign: 'center' },
  tiles: { flexDirection: 'row', gap: spacing.tileGap },
  note: { ...textStyles.secondary, color: colors.gray },
  footer: { marginTop: 'auto', gap: 14 },
  finish: { minHeight: 58 },
});
