import { fireEvent, screen } from '@testing-library/react-native';

/** "Ma musique" only shows tiles: the tracks are one touch further. */
export async function openAllTracks() {
  await fireEvent.press(await screen.findByRole('button', { name: /^Tous les morceaux, / }));
  await screen.findByRole('button', { name: 'Tout lire' });
}
