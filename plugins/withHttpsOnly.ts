import { AndroidConfig, withAndroidManifest, type ConfigPlugin } from 'expo/config-plugins';

/** Android refuses every unencrypted connection, whatever the code asks for. */
export const withHttpsOnly: ConfigPlugin = (config) =>
  withAndroidManifest(config, (manifest) => {
    const application = AndroidConfig.Manifest.getMainApplicationOrThrow(manifest.modResults);
    application.$['android:usesCleartextTraffic'] = 'false';
    return manifest;
  });
