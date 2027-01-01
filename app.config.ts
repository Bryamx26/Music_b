import type { ExpoConfig } from 'expo/config';

import { APP } from './config/app.ts';
import packageJson from './package.json' with { type: 'json' };
import { withHttpsOnly } from './plugins/withHttpsOnly.ts';
import { withReleaseSigning } from './plugins/withReleaseSigning.ts';
import { colors } from './src/ui/theme.ts';

/** Added by libraries or by the Expo template, and useless here (docs/07-securite.md). */
const BLOCKED_PERMISSIONS = [
  'android.permission.ACCESS_NETWORK_STATE',
  'android.permission.MODIFY_AUDIO_SETTINGS',
  'android.permission.READ_EXTERNAL_STORAGE',
  'android.permission.RECORD_AUDIO',
  'android.permission.SYSTEM_ALERT_WINDOW',
  'android.permission.VIBRATE',
  'android.permission.WRITE_EXTERNAL_STORAGE',
];

const config: ExpoConfig = {
  name: APP.name,
  slug: 'musique',
  scheme: APP.androidPackage,
  version: packageJson.version,
  platforms: ['android'],
  orientation: 'portrait',
  userInterfaceStyle: 'dark',
  backgroundColor: colors.smokeBottom,
  android: {
    package: APP.androidPackage,
    versionCode: 1,
    blockedPermissions: BLOCKED_PERMISSIONS,
  },
  plugins: [
    ['expo-router', { sitemap: false }],
    'expo-font',
    'expo-sqlite',
    'expo-system-ui',
    ['expo-splash-screen', { backgroundColor: colors.smokeBottom }],
    [
      'expo-audio',
      {
        recordAudioAndroid: false,
        microphonePermission: false,
        enableBackgroundPlayback: true,
        enableBackgroundRecording: false,
      },
    ],
  ],
};

export default withHttpsOnly(withReleaseSigning(config));
