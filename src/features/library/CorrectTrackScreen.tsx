import { useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';

import type { LibraryReader } from '@/domain/ports';
import type { TrackTags } from '@/domain/track';
import { useScreenMoves } from '@/features/navigation/useScreenMoves';
import { useServices } from '@/services/ServicesContext';
import type { TypedTags } from '@/services/trackEditor';
import { STRINGS } from '@/strings';
import { Button } from '@/ui/Button';
import { Field } from '@/ui/Field';
import { FormScreen } from '@/ui/FormScreen';

import { idFromRoute } from './collectionRoute';
import { useLibraryReading } from './useLibraryReading';

export function CorrectTrackScreen() {
  const router = useRouter();
  const trackId = idFromRoute(useLocalSearchParams<{ id: string }>().id);
  const track = useLibraryReading(
    useCallback(
      (library: LibraryReader) => (trackId === null ? null : library.findTrack(trackId)),
      [trackId],
    ),
  );
  const isGone = track === null;

  useEffect(() => {
    if (isGone) router.dismissTo('/');
  }, [isGone, router]);

  return track && <CorrectTrack trackId={track.id} tags={track} />;
}

/** Corrects what is written about a track. A refusal keeps everything as it was typed. */
function CorrectTrack({ trackId, tags }: { trackId: number; tags: TrackTags }) {
  const { goBack } = useScreenMoves();
  const { trackEditor } = useServices();
  const [typedTags, setTypedTags] = useState<TypedTags>({
    title: tags.title,
    artist: tags.artist ?? '',
    album: tags.album ?? '',
    genre: tags.genre ?? '',
  });
  const [isTitleRefused, setIsTitleRefused] = useState(false);
  const { title, fields, emptyField, emptyTitle, save } = STRINGS.correction;

  const type = (field: keyof TypedTags) => (text: string) => {
    setTypedTags({ ...typedTags, [field]: text });
    if (field === 'title') setIsTitleRefused(false);
  };

  function saveTags() {
    if (trackEditor.correct(trackId, typedTags).ok) goBack();
    else setIsTitleRefused(true);
  }

  return (
    <FormScreen
      title={title}
      backLabel={STRINGS.back}
      onBack={goBack}
      footer={<Button label={save} onPress={saveTags} style={{ minHeight: 58 }} />}
    >
      <Field
        label={fields.title}
        value={typedTags.title}
        onChangeText={type('title')}
        problem={isTitleRefused ? emptyTitle : null}
      />
      {(['artist', 'album', 'genre'] as const).map((field) => (
        <Field
          key={field}
          label={fields[field]}
          value={typedTags[field]}
          onChangeText={type(field)}
          placeholder={emptyField[field]}
        />
      ))}
    </FormScreen>
  );
}
