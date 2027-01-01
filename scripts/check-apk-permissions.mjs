// Usage: node scripts/check-apk-permissions.mjs <file.apk>
// Fails when the APK requests a permission that config/android-permissions.txt does not list.
import { execFileSync } from 'node:child_process';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

const ALLOW_LIST = new URL('../config/android-permissions.txt', import.meta.url);

const [apkPath] = process.argv.slice(2);
if (!apkPath) {
  console.error('Usage: node scripts/check-apk-permissions.mjs <file.apk>');
  process.exit(2);
}

const allowed = readAllowList();
const requested = readRequestedPermissions(apkPath);
const unexpected = requested.filter((permission) => !allowed.has(permission));

console.log(`Requested permissions:\n${requested.map((name) => `  ${name}`).join('\n')}`);
if (unexpected.length > 0) {
  console.error(`Not in config/android-permissions.txt:\n  ${unexpected.join('\n  ')}`);
  process.exit(1);
}

function readAllowList() {
  const lines = readFileSync(ALLOW_LIST, 'utf8').split('\n');
  return new Set(lines.map((line) => line.trim()).filter((line) => line && !line.startsWith('#')));
}

function readRequestedPermissions(path) {
  const output = execFileSync(findAapt2(), ['dump', 'permissions', path], { encoding: 'utf8' });
  // Also matches "uses-permission-sdk-23", requested from Android 6 only.
  const matches = output.matchAll(/^uses-permission[\w-]*: name='([^']+)'/gm);
  const permissions = [...new Set([...matches].map(([, name]) => name))].sort();
  if (permissions.length === 0) throw new Error(`aapt2 reported no permission:\n${output}`);
  return permissions;
}

function findAapt2() {
  if (process.env.AAPT2) return process.env.AAPT2;
  if (!process.env.ANDROID_HOME) throw new Error('Set ANDROID_HOME, or AAPT2.');
  const buildTools = join(process.env.ANDROID_HOME, 'build-tools');
  const [latest] = readdirSync(buildTools).sort((a, b) =>
    b.localeCompare(a, 'en', { numeric: true }),
  );
  return join(buildTools, latest, 'aapt2');
}
