import { useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useScreenMoves } from '@/features/navigation/useScreenMoves';
import { ListBar } from '@/features/player/ListBar';
import { useServices } from '@/services/ServicesContext';
import { STRINGS } from '@/strings';
import { Backdrop } from '@/ui/Backdrop';
import { backdrops, colors, spacing, textStyles } from '@/ui/theme';

import { BatteryHelp } from './BatteryHelp';
import { FileSizeLimit } from './FileSizeLimit';
import { LimitNote } from './LimitNote';
import { SettingRow } from './SettingRow';
import { SpaceSummary } from './SpaceSummary';

export function SettingsScreen() {
  const insets = useSafeAreaInsets();
  const { open } = useScreenMoves();
  const { appVersion } = useServices();
  const [barHeight, setBarHeight] = useState(0);
  const [isBatteryHelpOpen, setIsBatteryHelpOpen] = useState(false);
  const { title, credits, battery, privacy, version } = STRINGS.settings;
  return (
    <View style={styles.screen}>
      <Backdrop halos={backdrops.settings} />
      <ScrollView
        contentContainerStyle={[
          styles.content,
          {
            paddingTop: insets.top + 12,
            paddingBottom: Math.max(barHeight, insets.bottom) + 16,
          },
        ]}
      >
        <Text accessibilityRole="header" style={styles.title}>
          {title}
        </Text>
        <SpaceSummary />
        <FileSizeLimit>
          <LimitNote />
        </FileSizeLimit>
        <View>
          <SettingRow label={credits} onPress={() => open('/credits')} />
          <SettingRow label={battery} onPress={() => setIsBatteryHelpOpen(true)} />
        </View>
        <View style={styles.about}>
          <Text style={styles.note}>{privacy}</Text>
          <Text style={styles.note}>{version(appVersion)}</Text>
        </View>
      </ScrollView>
      <ListBar tab="settings" onHeightChange={setBarHeight} />
      <BatteryHelp isOpen={isBatteryHelpOpen} onClose={() => setIsBatteryHelpOpen(false)} />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.smokeBottom },
  content: { paddingHorizontal: spacing.screen, gap: 22 },
  title: { ...textStyles.screenTitle, color: colors.white },
  about: { paddingHorizontal: 12, gap: 8 },
  note: { ...textStyles.secondary, color: colors.gray },
});
