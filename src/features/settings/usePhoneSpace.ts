import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';

import { useIsInForeground } from '@/features/player/useIsInForeground';
import type { PhoneSpace } from '@/services/createServices';
import { useServices } from '@/services/ServicesContext';

/** Measured again after each change of the library, and each time the user comes back to it. */
export function usePhoneSpace(): PhoneSpace {
  const { library, measureSpace } = useServices();
  const isInForeground = useIsInForeground();
  const [space, setSpace] = useState(measureSpace);

  useFocusEffect(
    useCallback(() => {
      if (!isInForeground) return;
      const measure = () => setSpace(measureSpace());
      measure();
      return library.subscribe(measure);
    }, [library, measureSpace, isInForeground]),
  );
  return space;
}
