import type { PropsWithChildren } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { IconButton } from './Button';
import { colors, radii, textStyles } from './theme';

type BottomSheetProps = PropsWithChildren<{
  isOpen: boolean;
  title: string;
  subtitle?: string;
  closeLabel: string;
  /** Asked by the button, by a touch outside, or by the back button of Android. */
  onClose: () => void;
}>;

/** Panel over the bottom of the screen. It is a window of its own: nothing behind can be reached. */
export function BottomSheet(props: BottomSheetProps) {
  const { isOpen, title, subtitle, closeLabel, onClose, children } = props;
  const insets = useSafeAreaInsets();
  return (
    <Modal
      visible={isOpen}
      transparent
      statusBarTranslucent
      navigationBarTranslucent
      animationType="fade"
      onRequestClose={onClose}
    >
      <View style={styles.screen}>
        {/* Screen readers have the button, and the back gesture. */}
        <Pressable style={styles.scrim} onPress={onClose} accessible={false} />
        <View
          style={[styles.sheet, { marginTop: insets.top + 16, marginBottom: insets.bottom + 8 }]}
        >
          <ScrollView contentContainerStyle={styles.content} persistentScrollbar>
            <View style={styles.heading}>
              <View style={styles.titles}>
                <Text accessibilityRole="header" numberOfLines={3} style={styles.title}>
                  {title}
                </Text>
                {subtitle && (
                  <Text numberOfLines={1} style={styles.subtitle}>
                    {subtitle}
                  </Text>
                )}
              </View>
              <IconButton
                icon="close"
                iconSize={18}
                label={closeLabel}
                variant="soft"
                onPress={onClose}
              />
            </View>
            {children}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, justifyContent: 'flex-end' },
  scrim: { ...StyleSheet.absoluteFill, backgroundColor: colors.scrim },
  sheet: {
    flexShrink: 1,
    marginHorizontal: 8,
    borderRadius: radii.bar,
    backgroundColor: colors.bar,
    overflow: 'hidden',
  },
  content: { padding: 20, gap: 20 },
  heading: { flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
  titles: { flex: 1, gap: 2, paddingTop: 2 },
  title: { ...textStyles.sectionTitle, color: colors.white },
  subtitle: { ...textStyles.secondary, color: colors.gray },
});
