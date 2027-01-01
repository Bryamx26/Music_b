import { memo, type ReactElement } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useStore } from 'zustand';

import type { CatalogTrack } from '@/domain/catalog';
import { canBeRetried, isPending, type DownloadState } from '@/domain/download';
import { formatClock } from '@/domain/time';
import { useServices } from '@/services/ServicesContext';
import { STRINGS, describeDownload, describeTooLarge, formatMegabytes } from '@/strings';
import { RingDial } from '@/ui/Dial';
import { Icon, type IconName } from '@/ui/Icon';
import { Pill } from '@/ui/Pill';
import { MIN_TOUCH_SIZE, colors, textStyles } from '@/ui/theme';
import { useFocusOutline } from '@/ui/useFocusOutline';
import { useIsTextLarge } from '@/ui/useIsTextLarge';

const CIRCLE_SIZE = 42;

type CatalogTrackRowProps = {
  track: CatalogTrack;
  /** Its id in the library, once it is there. */
  libraryTrackId: number | null;
  limitBytes: number;
  onDownload: (track: CatalogTrack) => void;
  onOpenOptions: (trackId: number) => void;
  onChangeLimit: () => void;
};

/** A track of an album: how long and how heavy it is, and what can be done with it now. */
export const CatalogTrackRow = memo(function CatalogTrackRow(props: CatalogTrackRowProps) {
  const { track, libraryTrackId, limitBytes, onDownload, onOpenOptions, onChangeLimit } = props;
  const { title, sourceId, sizeBytes } = track;
  const { downloads } = useServices();
  // Only this row is drawn again when its download moves forward.
  const download = useStore(downloads.store, (state) => state.downloads[sourceId]);

  if (libraryTrackId !== null) {
    return (
      <Row title={title} detail={withDuration(track, STRINGS.album.inLibrary)}>
        <CircleButton
          label={STRINGS.track.options(title)}
          icon="check"
          look="filled"
          onPress={() => onOpenOptions(libraryTrackId)}
        />
      </Row>
    );
  }
  if (download && isPending(download)) {
    return (
      <Row title={title} detail={describeDownload(download, sizeBytes)} tone={toneOf(download)}>
        <CircleButton
          label={STRINGS.album.cancel(title)}
          icon="close"
          look={{ fraction: receivedFraction(download, sizeBytes) }}
          onPress={() => downloads.cancel([sourceId])}
        />
      </Row>
    );
  }
  if (sizeBytes > limitBytes) {
    return (
      <Row title={title} detail={describeTooLarge(sizeBytes, limitBytes)} tone="problem">
        <Pill role="button" label={STRINGS.album.changeLimit} onPress={onChangeLimit} />
      </Row>
    );
  }
  if (download?.status === 'failed') {
    return (
      <Row title={title} detail={describeDownload(download, sizeBytes)} tone="problem">
        {canBeRetried(download.problem) && (
          <Pill
            role="button"
            label={STRINGS.retry}
            spokenLabel={STRINGS.album.retry(title)}
            onPress={() => onDownload(track)}
          />
        )}
      </Row>
    );
  }
  return (
    <Row title={title} detail={withDuration(track, formatMegabytes(sizeBytes))}>
      <CircleButton
        label={STRINGS.album.download(title)}
        icon="download"
        look="outlined"
        onPress={() => onDownload(track)}
      />
    </Row>
  );
});

/** The catalogue does not always know how long a track is. */
function withDuration({ durationMs }: CatalogTrack, detail: string): string {
  return durationMs === null
    ? detail.charAt(0).toUpperCase() + detail.slice(1)
    : `${formatClock(durationMs)}, ${detail}`;
}

function receivedFraction(download: DownloadState, sizeBytes: number): number | null {
  return download.status === 'running' ? download.receivedBytes / sizeBytes : null;
}

type Tone = 'plain' | 'current' | 'problem';

function toneOf({ status }: DownloadState): Tone {
  return status === 'running' ? 'current' : 'plain';
}

type RowProps = {
  title: string;
  detail: string;
  tone?: Tone;
  children: ReactElement | false;
};

function Row({ title, detail, tone = 'plain', children }: RowProps) {
  const isTextLarge = useIsTextLarge();
  const isProblem = tone === 'problem';
  const isStacked = isTextLarge && isProblem;
  return (
    <View style={[styles.row, isProblem && styles.problemRow, isStacked && styles.stackedRow]}>
      <View accessible style={!isStacked && styles.texts}>
        <Text
          numberOfLines={isTextLarge ? 3 : 2}
          style={[styles.title, isProblem && styles.dimmedTitle]}
        >
          {title}
        </Text>
        <Text
          style={[
            styles.detail,
            tone === 'current' && styles.currentDetail,
            isProblem && styles.problemDetail,
          ]}
        >
          {detail}
        </Text>
      </View>
      {children}
    </View>
  );
}

type CircleButtonProps = {
  label: string;
  icon: IconName;
  /** With a fraction: inside a ring that fills up. */
  look: 'outlined' | 'filled' | { fraction: number | null };
  onPress: () => void;
};

function CircleButton({ label, icon, look, onPress }: CircleButtonProps) {
  const focus = useFocusOutline();
  const isFilled = look === 'filled';
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      {...focus.handlers}
      style={({ pressed }) => [styles.button, pressed && styles.pressed, focus.style]}
    >
      {typeof look === 'object' ? (
        <View style={styles.ring}>
          <RingDial fraction={look.fraction} size={MIN_TOUCH_SIZE} />
        </View>
      ) : (
        <View style={[styles.circle, isFilled ? styles.filled : styles.outlined]} />
      )}
      <Icon name={icon} size={isFilled ? 20 : 17} color={isFilled ? colors.night : colors.white} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    minHeight: 62,
    marginHorizontal: 8,
    paddingLeft: 12,
    paddingRight: 8,
    paddingVertical: 7,
    borderRadius: 24,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  // On a dark background: a halo would make the alert hard to read.
  problemRow: { backgroundColor: colors.panel, marginVertical: 2 },
  // A problem takes a whole sentence, and its button a word: larger, they do not fit side by side.
  stackedRow: { flexDirection: 'column', alignItems: 'flex-start', paddingVertical: 12 },
  texts: { flex: 1 },
  title: { ...textStyles.rowTitle, color: colors.white },
  dimmedTitle: { color: colors.gray },
  detail: { ...textStyles.secondary, color: colors.gray, fontVariant: ['tabular-nums'] },
  currentDetail: { color: colors.needle },
  problemDetail: { color: colors.alert },
  button: {
    width: MIN_TOUCH_SIZE,
    height: MIN_TOUCH_SIZE,
    borderRadius: MIN_TOUCH_SIZE / 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ring: { position: 'absolute' },
  circle: {
    position: 'absolute',
    width: CIRCLE_SIZE,
    height: CIRCLE_SIZE,
    borderRadius: CIRCLE_SIZE / 2,
  },
  filled: { backgroundColor: colors.white },
  outlined: { borderWidth: 1, borderColor: colors.outline },
  pressed: { opacity: 0.7 },
});
