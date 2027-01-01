import { STRINGS } from '@/strings';
import { AlertText } from '@/ui/AlertText';

export function PickerFailure() {
  return <AlertText text={STRINGS.library.pickerFailed} />;
}
