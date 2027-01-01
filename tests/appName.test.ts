import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';

import { APP } from '@config/app';

const ROOT = join(__dirname, '..');

function filesIn(path: string): string[] {
  return statSync(path).isDirectory()
    ? readdirSync(path).flatMap((name) => filesIn(join(path, name)))
    : [path];
}

it('writes the provisional name of the app in config/app.ts only', () => {
  const files = [join(ROOT, 'app.config.ts'), ...filesIn(join(ROOT, 'src'))];
  const offenders = files.filter((file) => readFileSync(file, 'utf8').includes(APP.name));

  expect(offenders.map((file) => relative(ROOT, file))).toEqual([]);
});
