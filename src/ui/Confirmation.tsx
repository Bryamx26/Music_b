import { StyleSheet, Text, View } from 'react-native';

import { Button } from './Button';
import { colors, textStyles } from './theme';

type ConfirmationProps = {
  /** What is lost, and what is kept. */
  body: string;
  confirmLabel: string;
  cancelLabel: string;
  onConfirm: () => void;
  onCancel: () => void;
};

/** Last question before something is emptied or deleted. Its title is the one of the sheet. */
export function Confirmation(props: ConfirmationProps) {
  const { body, confirmLabel, cancelLabel, onConfirm, onCancel } = props;
  return (
    <>
      <Text style={styles.body}>{body}</Text>
      <View style={styles.buttons}>
        <Button label={cancelLabel} onPress={onCancel} isOutlined style={styles.button} />
        <Button label={confirmLabel} onPress={onConfirm} style={styles.button} />
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  body: { ...textStyles.body, color: colors.gray },
  buttons: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  button: { flexGrow: 1, minHeight: 54 },
});
