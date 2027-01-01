import { useWindowDimensions } from 'react-native';

const LARGE_TEXT_SCALE = 1.3;

/** With a larger text, a line holds fewer words: names then need one more line to be read. */
export function useIsTextLarge(): boolean {
  return useWindowDimensions().fontScale > LARGE_TEXT_SCALE;
}
