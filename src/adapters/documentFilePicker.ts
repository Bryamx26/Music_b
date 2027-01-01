import { getDocumentAsync } from 'expo-document-picker';

import type { FilePicker } from '../domain/ports';

export const documentFilePicker: FilePicker = {
  async pickAudioFiles() {
    const { assets } = await getDocumentAsync({
      type: 'audio/*',
      multiple: true,
      // The import makes its own copy: a second one in the cache would waste the same space.
      copyToCacheDirectory: false,
    });
    return (assets ?? []).map(({ name, uri }) => ({ name, uri }));
  },
};
