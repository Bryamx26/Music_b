import { useEffect, useState, type PropsWithChildren } from 'react';

const DELAY_MS = 300;

/** What waits for something else. A wait that nobody notices shows nothing. */
export function Delayed({ children }: PropsWithChildren) {
  const [isShown, setIsShown] = useState(false);

  useEffect(() => {
    const timeout = setTimeout(() => setIsShown(true), DELAY_MS);
    return () => clearTimeout(timeout);
  }, []);

  return isShown ? children : null;
}
