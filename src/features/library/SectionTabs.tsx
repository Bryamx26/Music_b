import { StyleSheet, View } from 'react-native';

import { SECTIONS, type Section } from '@/domain/collection';
import { STRINGS } from '@/strings';
import { Pill } from '@/ui/Pill';
import { spacing } from '@/ui/theme';

type SectionTabsProps = { section: Section; onChange: (section: Section) => void };

export function SectionTabs({ section, onChange }: SectionTabsProps) {
  return (
    <View accessibilityRole="tablist" style={styles.tabs}>
      {SECTIONS.map((other) => (
        <Pill
          key={other}
          role="tab"
          label={STRINGS.library.sections[other]}
          isSelected={other === section}
          onPress={() => onChange(other)}
          style={styles.tab}
        />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  tabs: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, paddingHorizontal: spacing.screen },
  // Narrow sides: the four of them fit in a row, even on a small screen.
  tab: { flexGrow: 1, paddingHorizontal: 8 },
});
