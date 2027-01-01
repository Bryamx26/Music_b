import { usePathname, type Href } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { STRINGS } from '@/strings';
import { MIN_TOUCH_SIZE, colors, textStyles } from '@/ui/theme';
import { useFocusOutline } from '@/ui/useFocusOutline';

import { useScreenMoves } from './useScreenMoves';

const TABS = [
  { tab: 'library', href: '/' },
  { tab: 'catalog', href: '/catalog' },
  { tab: 'settings', href: '/settings' },
] as const satisfies readonly { tab: string; href: Href }[];

export type Tab = (typeof TABS)[number]['tab'];

/** Three tabs share a narrow row: from there, their names would not fit. */
const LARGEST_LABEL_SCALE = 1.3;

/** The three main screens. The tab of a screen opened from one of them leads back to it. */
export function TabRow({ tab: currentTab }: { tab: Tab }) {
  const { switchTo } = useScreenMoves();
  const pathname = usePathname();
  return (
    <View accessibilityRole="tablist" style={styles.row}>
      {TABS.map(({ tab, href }) => (
        <TabButton
          key={tab}
          label={STRINGS.tabs[tab]}
          isSelected={tab === currentTab}
          onPress={() => {
            if (pathname !== href) switchTo(href);
          }}
        />
      ))}
    </View>
  );
}

type TabButtonProps = { label: string; isSelected: boolean; onPress: () => void };

function TabButton({ label, isSelected, onPress }: TabButtonProps) {
  const focus = useFocusOutline();
  return (
    <Pressable
      accessibilityRole="tab"
      accessibilityLabel={label}
      accessibilityState={{ selected: isSelected }}
      onPress={onPress}
      {...focus.handlers}
      style={({ pressed }) => [
        styles.tab,
        isSelected && styles.selectedTab,
        pressed && styles.pressed,
        focus.style,
      ]}
    >
      <Text
        importantForAccessibility="no-hide-descendants"
        adjustsFontSizeToFit
        numberOfLines={1}
        maxFontSizeMultiplier={LARGEST_LABEL_SCALE}
        style={[styles.label, isSelected && styles.selectedLabel]}
      >
        {label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: 4 },
  tab: {
    flex: 1,
    minHeight: MIN_TOUCH_SIZE,
    paddingHorizontal: 2,
    borderRadius: MIN_TOUCH_SIZE / 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  selectedTab: { backgroundColor: colors.white },
  pressed: { opacity: 0.7 },
  label: { ...textStyles.label, color: colors.white },
  selectedLabel: { color: colors.night },
});
