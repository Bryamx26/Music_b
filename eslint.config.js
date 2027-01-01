const { defineConfig, globalIgnores } = require('eslint/config');
const expoConfig = require('eslint-config-expo/flat');

/** Rules of docs/05-architecture.md: what each layer may import from src/. */
const ALLOWED_LAYERS = {
  domain: [],
  data: ['domain'],
  adapters: ['domain'],
  services: ['domain', 'data', 'adapters'],
  ui: ['domain'],
  features: ['domain', 'services', 'ui'],
  app: ['domain', 'services', 'ui', 'features'],
};
const LAYERS = Object.keys(ALLOWED_LAYERS);

const layerZones = LAYERS.map((layer) => ({
  target: `./src/${layer}`,
  from: LAYERS.filter((other) => other !== layer && !ALLOWED_LAYERS[layer].includes(other)).map(
    (other) => `./src/${other}`,
  ),
  message: `src/${layer} may only import: ${[layer, ...ALLOWED_LAYERS[layer]].join(', ')} (docs/05-architecture.md).`,
}));

/** Libraries that reach the phone: files, database, audio, metadata. */
const DEVICE_LIBRARIES = [
  'expo-audio',
  'expo-document-picker',
  'expo-file-system',
  'expo-file-system/*',
  'expo-sqlite',
  'expo-sqlite/*',
  'music-metadata',
  'music-metadata/*',
  'strtok3',
  'strtok3/*',
];

module.exports = defineConfig([
  globalIgnores(['android/', 'ios/', 'dist/', 'coverage/', '.expo/', '**/*.generated.ts']),
  expoConfig,
  {
    settings: { 'import/resolver': { typescript: true, node: true } },
    rules: {
      'import/no-restricted-paths': ['error', { zones: layerZones }],
      'no-console': 'error',
    },
  },
  {
    files: ['src/**/*.{ts,tsx}'],
    languageOptions: { parserOptions: { projectService: true } },
    rules: {
      // A promise nobody waits for hides its failure.
      '@typescript-eslint/no-floating-promises': 'error',
      // TypeScript lets a function return a promise where nothing is expected.
      '@typescript-eslint/no-misused-promises': [
        'error',
        { checksVoidReturn: { attributes: false } },
      ],
    },
  },
  {
    files: ['src/**/*.{ts,tsx}'],
    ignores: ['src/data/**', 'src/adapters/**'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: DEVICE_LIBRARIES,
              message:
                'Only src/data and src/adapters may use this library (docs/05-architecture.md).',
            },
          ],
        },
      ],
    },
  },
  {
    files: ['src/domain/**/*.ts'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              regex: '^(?!\\./)',
              message: 'The domain only imports its own files (docs/05-architecture.md).',
            },
          ],
        },
      ],
    },
  },
  {
    files: ['scripts/**', 'plugins/**'],
    rules: { 'no-console': 'off' },
  },
]);
