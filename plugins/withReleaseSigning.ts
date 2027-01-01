import { withAppBuildGradle, type ConfigPlugin } from 'expo/config-plugins';

const DEBUG_SIGNING_CONFIG = `    signingConfigs {
        debug {`;

const RELEASE_SIGNING_CONFIG = `    signingConfigs {
        release {
            if (System.getenv('ANDROID_KEYSTORE_PATH')) {
                storeFile file(System.getenv('ANDROID_KEYSTORE_PATH'))
                storePassword System.getenv('ANDROID_KEYSTORE_PASSWORD')
                keyAlias System.getenv('ANDROID_KEY_ALIAS')
                keyPassword System.getenv('ANDROID_KEY_PASSWORD')
            }
        }
        debug {`;

/** In the release build type only: the debug build type keeps the debug key. */
const RELEASE_BUILD_TYPE = /(release \{[^}]*?signingConfig) signingConfigs\.debug/;
const SIGNING_CHOICE =
  "$1(System.getenv('ANDROID_KEYSTORE_PATH') ? signingConfigs.release : signingConfigs.debug)";

/**
 * Signs the release APK with the keystore named by the environment variable ANDROID_KEYSTORE_PATH.
 * Without it, the public debug key of the template is used, which is only good for tests.
 */
export const withReleaseSigning: ConfigPlugin = (config) =>
  withAppBuildGradle(config, (gradle) => {
    gradle.modResults.contents = addReleaseSigning(gradle.modResults.contents);
    return gradle;
  });

export function addReleaseSigning(buildGradle: string): string {
  const signed = buildGradle
    .replace(DEBUG_SIGNING_CONFIG, RELEASE_SIGNING_CONFIG)
    .replace(RELEASE_BUILD_TYPE, SIGNING_CHOICE);
  if (!signed.includes(RELEASE_SIGNING_CONFIG) || !signed.includes('? signingConfigs.release')) {
    throw new Error('withReleaseSigning: the build.gradle of the Expo template has changed.');
  }
  return signed;
}
