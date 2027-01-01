import { StyleSheet, Text, View, type TextStyle } from 'react-native';

import { colors, radii, textStyles } from './theme';

export type PanelItem = { title: string; detail: string; detailColor?: string };

type PanelProps = { heading: string; items: readonly PanelItem[] };

/** Dark card listing a title and a detail per line. */
export function Panel({ heading, items }: PanelProps) {
  return (
    <View style={styles.panel}>
      <Text accessibilityRole="header" style={styles.heading}>
        {heading}
      </Text>
      {items.map(({ title, detail, detailColor = colors.gray }, index) => (
        <View key={index} style={styles.item} accessible>
          <Text style={styles.title}>{title}</Text>
          <Text style={[styles.detail, { color: detailColor } satisfies TextStyle]}>{detail}</Text>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  panel: {
    paddingHorizontal: 18,
    paddingVertical: 6,
    borderRadius: radii.tile,
    backgroundColor: colors.panel,
  },
  heading: { ...textStyles.secondary, color: colors.gray, paddingVertical: 10 },
  item: { paddingVertical: 11, borderTopWidth: 1, borderTopColor: colors.separator },
  title: { ...textStyles.body, color: colors.white },
  detail: { ...textStyles.secondary },
});
