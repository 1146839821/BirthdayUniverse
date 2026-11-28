import tseslint from 'typescript-eslint';

export default tseslint.config(
  { ignores: ['dist*/**', 'artifacts/**', 'test-results/**', 'playwright-report/**', 'coverage/**', 'reference/**', 'private/**', '.private-stage/**'] },
  ...tseslint.configs.recommended,
  {
    files: ['**/*.{js,ts,mjs}'],
    rules: { 'no-debugger': 'error', 'no-var': 'error', 'prefer-const': 'error' },
  },
);
