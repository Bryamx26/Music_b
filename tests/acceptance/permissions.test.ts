import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const ROOT = join(__dirname, '../..');
const read = (path: string) => readFileSync(join(ROOT, path), 'utf8');

/**
 * Permissions written in the manifest of media3-exoplayer 1.9.1, which Android merges into the APK:
 * https://github.com/androidx/media/blob/1.9.1/libraries/exoplayer/src/main/AndroidManifest.xml
 * The library comes from Maven, so its manifest cannot be read from node_modules.
 */
const MEDIA3_VERSION = '1.9.1';
const MEDIA3_PERMISSIONS = [
  'android.permission.ACCESS_NETWORK_STATE',
  'android.permission.WAKE_LOCK',
];

describe('S0-10 the APK asks for no permission outside the list', () => {
  const allowed = read('config/android-permissions.txt');
  const appConfig = read('app.config.ts');
  /** `blockedPermissions` takes a permission out of the merged manifest. */
  const isHandled = (permission: string) =>
    allowed.split('\n').includes(permission) || appConfig.includes(`'${permission}'`);

  it('S0-10 knows the permissions of the version of Media3 used by expo-audio', () => {
    expect(read('node_modules/expo-audio/android/build.gradle')).toContain(
      `androidxMedia3Version = "${MEDIA3_VERSION}"`,
    );
  });

  it('S0-10 handles the permissions of the modules found in node_modules', () => {
    const declared = ['expo-audio', 'expo-file-system'].flatMap((module) =>
      [
        ...read(`node_modules/${module}/android/src/main/AndroidManifest.xml`).matchAll(
          /<uses-permission[^>]*android:name="([^"]+)"/g,
        ),
      ].map(([, name]) => name!),
    );

    expect(declared.length).toBeGreaterThan(0);
    expect(declared.filter((permission) => !isHandled(permission))).toEqual([]);
  });

  // DEFECT: WAKE_LOCK is neither allowed nor blocked. The APK asks for it, so the step "Check the
  // permissions of the APK" of the CI fails, and no APK is published.
  it.failing('S0-10 handles the permissions of Media3', () => {
    expect(MEDIA3_PERMISSIONS.filter((permission) => !isHandled(permission))).toEqual([]);
  });
});
