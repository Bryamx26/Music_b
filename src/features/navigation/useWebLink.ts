import { useCallback, useState } from 'react';
import { Linking } from 'react-native';

import { isAllowedLink } from '@/domain/webLinks';

/** Opens the pages of the catalogue and of its licenses, and no other one, in the browser. */
export function useWebLink() {
  const [hasLinkFailed, setHasLinkFailed] = useState(false);

  const openLink = useCallback(async (address: string) => {
    if (!isAllowedLink(address)) return;
    setHasLinkFailed(false);
    try {
      await Linking.openURL(address);
    } catch {
      setHasLinkFailed(true);
    }
  }, []);

  return { openLink, hasLinkFailed };
}
