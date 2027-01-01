import { useState } from 'react';

import { colors } from './theme';

const OUTLINE = { outlineWidth: 2, outlineColor: colors.needle, outlineOffset: 3 } as const;

/** Keyboard and switch users see which element is selected. */
export function useFocusOutline() {
  const [isFocused, setIsFocused] = useState(false);
  return {
    handlers: { onFocus: () => setIsFocused(true), onBlur: () => setIsFocused(false) },
    style: isFocused && OUTLINE,
  };
}
