import { useStartImport } from '@/features/import/useImport';
import { STRINGS } from '@/strings';

import { CollectionScreen } from './CollectionScreen';
import { useCollection } from './useCollection';

export function AllTracksScreen() {
  const details = useCollection({ type: 'all' });
  const { startImport } = useStartImport();
  return (
    <CollectionScreen
      details={details}
      empty={{
        title: STRINGS.library.emptyTitle,
        body: STRINGS.library.emptyBody,
        action: { label: STRINGS.library.import, icon: 'plus', onPress: () => void startImport() },
      }}
    />
  );
}
