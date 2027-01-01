import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';

import { leastUsedColor } from '@/domain/category';
import { idFromRoute } from '@/features/library/collectionRoute';
import { useServices } from '@/services/ServicesContext';
import { STRINGS } from '@/strings';
import { FormScreen } from '@/ui/FormScreen';
import { TILE_PALETTE } from '@/ui/tileColors';

import { CategoryForm, SaveButton, useCategoryForm } from './CategoryForm';

/** Creates a category. Opened from tracks that wait to be filed, it holds them from the start. */
export function NewCategoryScreen() {
  const router = useRouter();
  const { library, categoryEditor } = useServices();
  const trackIds = idsFromRoute(useLocalSearchParams<{ tracks?: string }>().tracks);
  // Only read once: the choice of the user must not change under his eyes.
  const [suggestedColor] = useState(() =>
    leastUsedColor(
      TILE_PALETTE,
      library.listCategories([]).map(({ color }) => color),
    ),
  );
  const form = useCategoryForm({
    initial: { name: '', color: suggestedColor },
    onSave(draft) {
      const created = categoryEditor.create(draft, trackIds);
      if (!created.ok) return created;
      if (trackIds.length > 0) router.back();
      else router.replace(`/category/${created.value}`);
      return created;
    },
  });

  return (
    <FormScreen
      title={STRINGS.category.create}
      backLabel={STRINGS.back}
      onBack={() => router.back()}
      footer={<SaveButton label={STRINGS.category.confirmCreation} form={form} />}
    >
      <CategoryForm form={form} trackCount={trackIds.length} durationsMs={[]} isNameFocused />
    </FormScreen>
  );
}

function idsFromRoute(ids: string | undefined): number[] {
  return (ids ?? '')
    .split(',')
    .map(idFromRoute)
    .filter((id) => id !== null);
}
