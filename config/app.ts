/** The only place where the name of the app is written. */
export const APP = {
  name: 'Music_b',
  /** Never change it: Android would see another app, without the music already imported. */
  androidPackage: 'tech.bryam.musique',
  /** Shows the time spent hashing and reading metadata after an import. Turn off before the first real release. */
  showImportDiagnostics: true,
} as const;
