import { useCallback, useEffect, useState } from 'react';

import { openAppServices, type AppServices } from '@/services/appServices';

export type Startup =
  { status: 'opening' } | { status: 'ready'; services: AppServices } | { status: 'failed' };

export function useStartup() {
  const [startup, setStartup] = useState<Startup>({ status: 'opening' });

  const open = useCallback(() => {
    openAppServices().then(
      (services) => setStartup({ status: 'ready', services }),
      () => setStartup({ status: 'failed' }),
    );
  }, []);

  useEffect(open, [open]);
  return { startup, open };
}
