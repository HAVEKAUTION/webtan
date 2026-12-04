import js from '@eslint/js';
import tseslint from 'typescript-eslint';
import reactHooks from 'eslint-plugin-react-hooks';
import globals from 'globals';

const engineForbidden = ['Date', 'performance', 'window', 'document', 'setTimeout', 'setInterval', 'fetch'];

export default tseslint.config(
  { ignores: ['**/node_modules/**', '**/dist/**', '**/coverage/**', 'bug-reports/**', '**/.wrangler/**'] },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    rules: {
      '@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_', varsIgnorePattern: '^_' }],
      '@typescript-eslint/consistent-type-imports': 'error',
    },
  },
  {
    // Engine purity (CLAUDE.md): no hidden randomness, clocks, DOM, timers, network or console.
    files: ['packages/engine/src/**/*.ts'],
    rules: {
      'no-restricted-properties': [
        'error',
        { object: 'Math', property: 'random', message: 'Use the seeded RNG in game state.' },
      ],
      'no-restricted-globals': [
        'error',
        ...engineForbidden.map((name) => ({ name, message: 'Engine must be pure (see CLAUDE.md).' })),
      ],
      'no-console': 'error',
    },
  },
  {
    files: ['apps/web/**/*.{ts,tsx}'],
    plugins: { 'react-hooks': reactHooks },
    languageOptions: { globals: globals.browser },
    rules: reactHooks.configs.recommended.rules,
  },
  {
    files: ['tools/**/*.ts', '*.config.{js,ts}', 'apps/web/*.config.ts'],
    languageOptions: { globals: globals.node },
  },
);
