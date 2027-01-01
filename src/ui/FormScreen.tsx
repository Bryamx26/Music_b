import type { PropsWithChildren, ReactNode } from 'react';
import { KeyboardAvoidingView, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Backdrop } from './Backdrop';
import { TitleBar } from './TitleBar';
import { backdrops, colors, spacing } from './theme';

type FormScreenProps = PropsWithChildren<{
  title: string;
  backLabel: string;
  onBack: () => void;
  /** Main button, at the bottom of the screen or just above the keyboard. */
  footer: ReactNode;
}>;

export function FormScreen({ title, backLabel, onBack, footer, children }: FormScreenProps) {
  const insets = useSafeAreaInsets();
  return (
    <View style={styles.screen}>
      <Backdrop halos={backdrops.form} />
      <KeyboardAvoidingView behavior="padding" style={styles.form}>
        <ScrollView
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={[
            styles.content,
            { paddingTop: insets.top + 12, paddingBottom: insets.bottom + 26 },
          ]}
        >
          <TitleBar title={title} backLabel={backLabel} onBack={onBack} />
          {children}
          <View style={styles.footer}>{footer}</View>
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.smokeBottom },
  form: { flex: 1 },
  content: { flexGrow: 1, paddingHorizontal: spacing.screen, gap: 22 },
  footer: { marginTop: 'auto', gap: 8 },
});
