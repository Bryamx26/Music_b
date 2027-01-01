import { StyleSheet, Text, View, useWindowDimensions } from 'react-native';

import { STRINGS, splitFreeSpace } from '@/strings';
import { LinearDial } from '@/ui/Dial';
import { DotNumber } from '@/ui/DotNumber';
import { colors, spacing, textStyles } from '@/ui/theme';

import { usePhoneSpace } from './usePhoneSpace';

/** What is left on the phone, and the part of the music. The dial fills up with the phone. */
export function SpaceSummary() {
  const { width } = useWindowDimensions();
  const { freeBytes, totalBytes, musicBytes } = usePhoneSpace();
  const usedBytes = Math.max(0, totalBytes - freeBytes);
  const { value, unit, label } = splitFreeSpace(freeBytes);
  const { freeSpace, freeSpaceUnit, usedSpace, spaceNote } = STRINGS.settings;
  return (
    <View style={styles.summary}>
      <Text accessibilityRole="header" style={styles.heading}>
        {freeSpace}
      </Text>
      <DotNumber value={value} size={104} label={label} />
      <Text style={styles.unit}>{freeSpaceUnit(unit, totalBytes)}</Text>
      <LinearDial
        fraction={totalBytes > 0 ? usedBytes / totalBytes : null}
        width={width - 2 * spacing.screen}
        label={usedSpace(usedBytes, musicBytes)}
      />
      <Text style={styles.note}>{spaceNote(musicBytes)}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  summary: { alignItems: 'center', gap: 4 },
  heading: { ...textStyles.sectionTitle, color: colors.white, marginBottom: 4 },
  unit: { ...textStyles.rowTitle, color: colors.white, marginBottom: 10 },
  note: { ...textStyles.label, color: colors.gray, textAlign: 'center', marginTop: 8 },
});
