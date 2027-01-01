import { useState } from 'react';
import { Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';

import type { CategoryDraft, CategoryNameProblem } from '@/domain/category';
import type { Result } from '@/domain/result';
import { STRINGS, describeNameProblem } from '@/strings';
import { Button } from '@/ui/Button';
import { Field } from '@/ui/Field';
import { Icon } from '@/ui/Icon';
import { Tile } from '@/ui/Tile';
import { colors, spacing, textStyles, tiles } from '@/ui/theme';
import { tileColorsFrom } from '@/ui/tileColors';
import { useFocusOutline } from '@/ui/useFocusOutline';

type TileName = keyof typeof tiles;
const TILE_NAMES = Object.keys(tiles) as TileName[];

type FormOptions = {
  initial: CategoryDraft;
  onSave: (draft: CategoryDraft) => Result<unknown, CategoryNameProblem>;
};

/** What is typed, and why it was refused. A refusal keeps everything as it was typed. */
export function useCategoryForm({ initial, onSave }: FormOptions) {
  const [draft, setDraft] = useState(initial);
  const [problem, setProblem] = useState<CategoryNameProblem | null>(null);
  return {
    draft,
    problem,
    change(change: Partial<CategoryDraft>) {
      setDraft({ ...draft, ...change });
      if (change.name !== undefined) setProblem(null);
    },
    save() {
      const saved = onSave(draft);
      if (!saved.ok) setProblem(saved.problem);
    },
  };
}

type CategoryFormProps = {
  form: ReturnType<typeof useCategoryForm>;
  /** What the category holds, to draw its tile as it will be. */
  trackCount: number;
  durationsMs: readonly number[];
  isNameFocused: boolean;
};

export function CategoryForm(props: CategoryFormProps) {
  const { form, trackCount, durationsMs, isNameFocused } = props;
  const { draft, problem, change } = form;
  const { width } = useWindowDimensions();
  return (
    <>
      <View style={[styles.preview, { width: (width - 2 * spacing.screen) / 2 }]}>
        <Tile
          name={draft.name.trim() || STRINGS.category.namePreview}
          count={trackCount}
          countLabel={
            trackCount > 0 ? STRINGS.library.trackCountLabel(trackCount) : STRINGS.library.noTrack
          }
          durationsMs={durationsMs}
          colors={tileColorsFrom(draft.color)}
        />
      </View>
      <Field
        label={STRINGS.category.name}
        value={draft.name}
        onChangeText={(name) => change({ name })}
        problem={problem && describeNameProblem(problem)}
        autoFocus={isNameFocused}
      />
      <View style={styles.palette}>
        <Text style={styles.label} importantForAccessibility="no">
          {STRINGS.category.color}
        </Text>
        <View
          accessibilityRole="radiogroup"
          accessibilityLabel={STRINGS.category.color}
          style={styles.swatches}
        >
          {TILE_NAMES.map((tileName) => (
            <Swatch
              key={tileName}
              tileName={tileName}
              isChosen={tiles[tileName].base === draft.color}
              onPress={() => change({ color: tiles[tileName].base })}
            />
          ))}
        </View>
      </View>
    </>
  );
}

export function SaveButton({ label, form }: { label: string; form: CategoryFormProps['form'] }) {
  return <Button label={label} onPress={form.save} style={styles.save} />;
}

type SwatchProps = { tileName: TileName; isChosen: boolean; onPress: () => void };

/** The chosen color has a mark too: the color alone must not tell it. */
function Swatch({ tileName, isChosen, onPress }: SwatchProps) {
  const focus = useFocusOutline();
  const { base, text } = tiles[tileName];
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityLabel={STRINGS.category.colors[tileName]}
      accessibilityState={{ checked: isChosen }}
      onPress={onPress}
      {...focus.handlers}
      style={[styles.ring, isChosen && styles.chosenRing, focus.style]}
    >
      <View style={[styles.swatch, { backgroundColor: base }]}>
        {isChosen && <Icon name="check" size={20} color={text} />}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  preview: { alignSelf: 'center' },
  palette: { gap: 8 },
  label: { ...textStyles.label, color: colors.gray, paddingHorizontal: 20 },
  swatches: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', gap: 2 },
  ring: {
    padding: 2,
    borderWidth: 2,
    borderColor: 'transparent',
    borderRadius: 26,
  },
  chosenRing: { borderColor: colors.white },
  swatch: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  save: { minHeight: 58 },
});
