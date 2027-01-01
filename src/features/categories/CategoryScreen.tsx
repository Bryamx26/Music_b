import { useRouter } from 'expo-router';

import { CollectionScreen } from '@/features/library/CollectionScreen';
import { useCategoryOfRoute } from '@/features/library/useCollection';
import { STRINGS } from '@/strings';
import { Button, IconButton } from '@/ui/Button';
import { tileColorsOf } from '@/ui/tileColors';

export function CategoryScreen() {
  const router = useRouter();
  const category = useCategoryOfRoute();
  if (!category) return <CollectionScreen details={null} />;

  const { id, details } = category;
  const tile = tileColorsOf(details);
  const openAddTracks = () => router.push(`/category/${id}/add`);
  return (
    <CollectionScreen
      details={details}
      actions={
        <>
          <IconButton
            icon="plus"
            iconSize={18}
            label={STRINGS.category.addTracks}
            variant="outlined"
            tile={tile}
            onPress={openAddTracks}
          />
          <Button
            label={STRINGS.category.edit}
            isOutlined
            tile={tile}
            onPress={() => router.push(`/category/${id}/edit`)}
          />
        </>
      }
      empty={{
        title: STRINGS.category.emptyTitle,
        body: STRINGS.category.emptyBody,
        action: { label: STRINGS.category.addTracks, icon: 'plus', onPress: openAddTracks },
      }}
    />
  );
}
