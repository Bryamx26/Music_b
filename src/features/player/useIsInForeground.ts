import { useSyncExternalStore } from 'react';
import { AppState } from 'react-native';

/** False while the screen is off or another app is in front, even if the music goes on. */
export function useIsInForeground(): boolean {
  return useSyncExternalStore(subscribe, isInForeground);
}

function subscribe(onChange: () => void) {
  const subscription = AppState.addEventListener('change', onChange);
  return () => subscription.remove();
}

function isInForeground() {
  return AppState.currentState !== 'background';
}
