import { useIsFocused } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import type { LibraryReader } from '@/domain/ports';
import { CategoryPills } from '@/features/categories/CategoryPills';
import { useScreenMoves } from '@/features/navigation/useScreenMoves';
import { useServices } from '@/services/ServicesContext';
import { STRINGS } from '@/strings';
import { BottomSheet } from '@/ui/BottomSheet';
import { Confirmation } from '@/ui/Confirmation';
import { Icon, type IconName } from '@/ui/Icon';
import { MIN_TOUCH_SIZE, colors, textStyles } from '@/ui/theme';
import { useFocusOutline } from '@/ui/useFocusOutline';

import { useLibraryReading } from './useLibraryReading';

type TrackOptionsProps = {
  /** `null` while the sheet is closed. */
  trackId: number | null;
  /** The category whose list shows the track, if any. */
  categoryId?: number;
  /** Opens the file picker, to give its file back to a track that has lost it. */
  onImport: () => void;
  onClose: () => void;
};

/** What can be done with a track: file it, correct it, delete it, or import it again. */
export function TrackOptions({ trackId, categoryId, onImport, onClose }: TrackOptionsProps) {
  const track = useLibraryReading(
    useCallback(
      (library: LibraryReader) => (trackId === null ? null : library.findTrack(trackId)),
      [trackId],
    ),
  );
  const { trackEditor } = useServices();
  const [isRemoving, setIsRemoving] = useState(false);
  // The sheet is a window over all the screens: it must let the next one show, then comes back.
  const isScreenVisible = useIsFocused();

  function close() {
    setIsRemoving(false);
    onClose();
  }

  // Deleted from elsewhere, or by the end of this very sheet.
  const isGone = trackId !== null && track === null;
  useEffect(() => {
    if (isGone) onClose();
  }, [isGone, onClose]);

  if (!track) return null;
  if (isRemoving) {
    return (
      <BottomSheet
        isOpen={isScreenVisible}
        title={STRINGS.track.removeTitle(track.title)}
        closeLabel={STRINGS.close}
        onClose={close}
      >
        <Confirmation
          body={STRINGS.track.removeBody}
          confirmLabel={STRINGS.track.remove}
          cancelLabel={STRINGS.track.keep}
          onConfirm={() => {
            close();
            trackEditor.remove(track.id);
          }}
          onCancel={() => setIsRemoving(false)}
        />
      </BottomSheet>
    );
  }
  return (
    <BottomSheet
      isOpen={isScreenVisible}
      title={track.title}
      subtitle={track.artist ?? STRINGS.unknownArtist}
      closeLabel={STRINGS.close}
      onClose={close}
    >
      {track.isMissing ? (
        <MissingFile
          onImport={() => {
            close();
            onImport();
          }}
        />
      ) : (
        <Filing trackId={track.id} categoryId={categoryId} onClose={close} />
      )}
      <OptionRow icon="delete" label={STRINGS.track.remove} onPress={() => setIsRemoving(true)} />
    </BottomSheet>
  );
}

function MissingFile({ onImport }: { onImport: () => void }) {
  return (
    <>
      <Text style={styles.note}>{STRINGS.track.missingFile}</Text>
      <OptionRow icon="plus" label={STRINGS.track.importAgain} onPress={onImport} />
    </>
  );
}

type FilingProps = { trackId: number; categoryId?: number; onClose: () => void };

function Filing({ trackId, categoryId, onClose }: FilingProps) {
  const { open } = useScreenMoves();
  const { categoryEditor } = useServices();
  return (
    <>
      <CategoryPills heading={STRINGS.track.fileUnder} trackIds={[trackId]} />
      <View>
        {categoryId !== undefined && (
          <OptionRow
            icon="leave"
            label={STRINGS.track.takeOut}
            onPress={() => {
              categoryEditor.removeTracks(categoryId, [trackId]);
              onClose();
            }}
          />
        )}
        <OptionRow
          icon="edit"
          label={STRINGS.track.correct}
          onPress={() => {
            onClose();
            open(`/track/${trackId}`);
          }}
        />
      </View>
    </>
  );
}

type OptionRowProps = { icon: IconName; label: string; onPress: () => void };

function OptionRow({ icon, label, onPress }: OptionRowProps) {
  const focus = useFocusOutline();
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      {...focus.handlers}
      style={({ pressed }) => [styles.option, pressed && styles.pressed, focus.style]}
    >
      <Icon name={icon} size={20} color={colors.white} />
      <Text style={styles.optionLabel}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  note: { ...textStyles.body, color: colors.gray },
  option: {
    minHeight: MIN_TOUCH_SIZE + 4,
    paddingVertical: 8,
    borderRadius: 20,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
  },
  optionLabel: { ...textStyles.rowTitle, flexShrink: 1, color: colors.white },
  pressed: { opacity: 0.7 },
});
