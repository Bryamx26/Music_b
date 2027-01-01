import { act } from '@testing-library/react-native';
import { AppState, type AppStateStatus } from 'react-native';

/** Lets a test lock the phone. Undone by `jest.restoreAllMocks()` and `switchTo('active')`. */
export function controlAppState() {
  const listeners = new Set<(state: AppStateStatus) => void>();
  jest.spyOn(AppState, 'addEventListener').mockImplementation((_type, listener) => {
    const onChange = listener as (state: AppStateStatus) => void;
    listeners.add(onChange);
    return { remove: () => listeners.delete(onChange) };
  });
  return {
    switchTo: (state: AppStateStatus) =>
      act(() => {
        AppState.currentState = state;
        listeners.forEach((listener) => listener(state));
      }),
  };
}
