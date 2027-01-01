import { useEffect, useState } from 'react';

const TYPING_PAUSE_MS = 120;

/** Follows a text once the user pauses: the work it asks for must not slow down the typing. */
export function useDebounced(text: string): string {
  const [settledText, setSettledText] = useState(text);

  useEffect(() => {
    const timer = setTimeout(() => setSettledText(text), TYPING_PAUSE_MS);
    return () => clearTimeout(timer);
  }, [text]);

  return settledText;
}
