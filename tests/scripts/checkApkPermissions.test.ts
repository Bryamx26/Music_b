import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const SCRIPT = join(__dirname, '../../scripts/check-apk-permissions.mjs');

describe('check-apk-permissions', () => {
  let folder: string;

  beforeEach(() => {
    folder = mkdtempSync(join(tmpdir(), 'aapt2-'));
  });
  afterEach(() => rmSync(folder, { recursive: true }));

  /** Runs the script with an `aapt2` that answers like the real one. */
  function checkApkRequesting(...lines: string[]) {
    const aapt2 = join(folder, 'aapt2');
    const output = ['package: tech.bryam.musique', ...lines].join('\n');
    writeFileSync(aapt2, `#!/bin/sh\ncat <<'END'\n${output}\nEND\n`, { mode: 0o755 });
    return spawnSync(process.execPath, [SCRIPT, 'app.apk'], {
      env: { ...process.env, AAPT2: aapt2 },
      encoding: 'utf8',
    });
  }

  it('accepts the permissions of the list', () => {
    const { status } = checkApkRequesting("uses-permission: name='android.permission.INTERNET'");

    expect(status).toBe(0);
  });

  it.each(['uses-permission', 'uses-permission-sdk-23'])('refuses an unknown %s', (tag) => {
    const { status, stderr } = checkApkRequesting(
      "uses-permission: name='android.permission.INTERNET'",
      `${tag}: name='android.permission.RECORD_AUDIO' maxSdkVersion='32'`,
    );

    expect(status).toBe(1);
    expect(stderr).toContain('android.permission.RECORD_AUDIO');
  });

  it('fails instead of passing when nothing can be read', () => {
    expect(checkApkRequesting().status).not.toBe(0);
  });
});
