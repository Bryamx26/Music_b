const preset = require('jest-expo/android/jest-preset');

const SCRIPT_FILES = '\\.[jt]sx?$';
const [babelJest, babelOptions] = preset.transform[SCRIPT_FILES];

/** Packages published as modern modules only, which Jest must compile like the code of the app. */
const ESM_PACKAGES = [
  'react-native',
  '@react-native',
  'expo',
  '@expo',
  'standard-navigation',
  '@shopify/flash-list',
  'music-metadata',
  'strtok3',
  'token-types',
  'media-typer',
  'win-guid',
  '@tokenizer',
  '@borewit',
];

/** @type {import('jest').Config} */
module.exports = {
  ...preset,
  testMatch: ['<rootDir>/tests/**/*.test.{ts,tsx}'],
  // The first run compiles React Native and the router inside the first screen test.
  testTimeout: 60_000,
  transform: {
    ...preset.transform,
    // music-metadata loads its parsers with import(). Metro supports it, Jest needs this plugin.
    [SCRIPT_FILES]: [
      babelJest,
      { ...babelOptions, plugins: ['@babel/plugin-transform-dynamic-import'] },
    ],
  },
  transformIgnorePatterns: [
    `/node_modules/(?!(${ESM_PACKAGES.join('|')}))`,
    '/node_modules/@react-native/babel-preset/',
  ],
};
