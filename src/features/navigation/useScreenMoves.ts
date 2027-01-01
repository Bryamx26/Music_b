import { useFocusEffect, useRouter, type Href } from 'expo-router';
import { useCallback, useMemo, useRef } from 'react';

/**
 * Goes from one screen to another, once: the next orders are ignored until this screen shows again.
 * A double touch must neither open a screen twice, nor close the one behind too.
 */
export function useScreenMoves() {
  const router = useRouter();
  const isLeaving = useRef(false);

  useFocusEffect(
    useCallback(() => {
      isLeaving.current = false;
    }, []),
  );

  return useMemo(() => {
    const once = (move: () => void) => {
      if (isLeaving.current) return;
      isLeaving.current = true;
      move();
    };
    return {
      open: (href: Href) => once(() => router.push(href)),
      replaceWith: (href: Href) => once(() => router.replace(href)),
      goBack: () => once(() => router.back()),
      /** To a screen of the bottom bar. Closes what is open over it. */
      switchTo: (tab: Href) => once(() => router.dismissTo(tab)),
    };
  }, [router]);
}
