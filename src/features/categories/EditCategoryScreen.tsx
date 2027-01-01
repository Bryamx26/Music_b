import { useState } from 'react';

import type { CollectionDetails } from '@/domain/collection';
import { useCategoryOfRoute } from '@/features/library/useCollection';
import { useScreenMoves } from '@/features/navigation/useScreenMoves';
import { useServices } from '@/services/ServicesContext';
import { STRINGS } from '@/strings';
import { BottomSheet } from '@/ui/BottomSheet';
import { Button } from '@/ui/Button';
import { Confirmation } from '@/ui/Confirmation';
import { FormScreen } from '@/ui/FormScreen';

import { CategoryForm, SaveButton, useCategoryForm } from './CategoryForm';

export function EditCategoryScreen() {
  const category = useCategoryOfRoute();
  return category && <EditCategory {...category} />;
}

/** Renames a category, changes its color, empties it or deletes it. */
function EditCategory({ id, details }: { id: number; details: CollectionDetails }) {
  const { goBack } = useScreenMoves();
  const { categoryEditor } = useServices();
  const [question, setQuestion] = useState<'clear' | 'remove' | null>(null);
  const { trackCount, durationsMs } = details;
  const name = details.name ?? '';
  const form = useCategoryForm({
    initial: { name, color: details.color ?? '' },
    onSave(draft) {
      const updated = categoryEditor.update(id, draft);
      if (updated.ok) goBack();
      return updated;
    },
  });

  return (
    <FormScreen
      title={STRINGS.category.editTitle}
      backLabel={STRINGS.back}
      onBack={goBack}
      footer={
        <>
          {trackCount > 0 && (
            <Button
              label={STRINGS.category.clear}
              isOutlined
              onPress={() => setQuestion('clear')}
            />
          )}
          <Button
            label={STRINGS.category.remove}
            isOutlined
            onPress={() => setQuestion('remove')}
          />
          <SaveButton label={STRINGS.category.save} form={form} />
        </>
      }
    >
      <CategoryForm
        form={form}
        trackCount={trackCount}
        durationsMs={durationsMs}
        isNameFocused={false}
      />
      <BottomSheet
        isOpen={question === 'clear'}
        title={STRINGS.category.clearTitle(name)}
        closeLabel={STRINGS.close}
        onClose={() => setQuestion(null)}
      >
        <Confirmation
          body={STRINGS.category.clearBody(trackCount)}
          confirmLabel={STRINGS.category.confirmClearing}
          cancelLabel={STRINGS.category.keep}
          onConfirm={() => {
            setQuestion(null);
            categoryEditor.removeAllTracks(id);
            goBack();
          }}
          onCancel={() => setQuestion(null)}
        />
      </BottomSheet>
      <BottomSheet
        isOpen={question === 'remove'}
        title={STRINGS.category.removeTitle(name)}
        closeLabel={STRINGS.close}
        onClose={() => setQuestion(null)}
      >
        <Confirmation
          body={STRINGS.category.removeBody(trackCount)}
          confirmLabel={STRINGS.category.confirmRemoval}
          cancelLabel={STRINGS.category.keep}
          onConfirm={() => {
            setQuestion(null);
            // The screen closes by itself once the category is gone.
            categoryEditor.remove(id);
          }}
          onCancel={() => setQuestion(null)}
        />
      </BottomSheet>
    </FormScreen>
  );
}
