import js from '@eslint/js';
import globals from 'globals';

/** The domain is plain logic: it may not reach the page, the browser or the network. */
const domainOnly = {
  files: ['src/domain/**/*.js'],
  languageOptions: { globals: {} },
  rules: {
    'no-restricted-imports': ['error', { patterns: ['../*'] }],
  },
};

export default [
  { ignores: ['out/', 'vendor/', 'test-results/', 'playwright-report/'] },
  js.configs.recommended,
  {
    rules: {
      eqeqeq: ['error', 'always', { null: 'ignore' }],
      'no-unused-vars': ['error', { varsIgnorePattern: '^_', argsIgnorePattern: '^_', caughtErrors: 'all' }],
      'no-var': 'error',
      'prefer-const': 'error',
    },
  },
  { files: ['src/!(domain)/**/*.js', 'src/*.js'], languageOptions: { globals: globals.browser } },
  {
    files: ['src/service-worker.js'],
    languageOptions: { globals: { ...globals.serviceworker, BUILD: 'readonly' } },
  },
  { files: ['api/**', 'scripts/**', 'tests/**', '*.config.js'], languageOptions: { globals: globals.node } },
  { files: ['tests/e2e/**'], languageOptions: { globals: { ...globals.node, ...globals.browser } } },
  domainOnly,
];
