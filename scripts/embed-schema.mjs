// Metro cannot import a .sql file: this copies schema.sql into a module.
// A test fails when the two differ.
import { readFileSync, writeFileSync } from 'node:fs';

const SCHEMA = new URL('../src/data/schema.sql', import.meta.url);
const MODULE = new URL('../src/data/schema.generated.ts', import.meta.url);

const sql = readFileSync(SCHEMA, 'utf8');
writeFileSync(
  MODULE,
  `// Generated from schema.sql by \`npm run schema:embed\`. Do not edit.\nexport const SCHEMA_V1 = ${JSON.stringify(sql)};\n`,
);
