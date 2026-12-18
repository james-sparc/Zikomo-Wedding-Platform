import js from '@eslint/js'
import ts from 'typescript-eslint'

export default ts.config(
  { ignores: ['reference/**', '**/node_modules/**', '**/dist/**', '**/release/**', '**/.expo/**', '**/coverage/**', '**/test-results/**', '**/playwright-report/**', 'supabase/functions/**'] },
  js.configs.recommended,
  ...ts.configs.recommended,
  {
    files: ['**/*.{ts,tsx,mjs,cjs}'],
    rules: {
      '@typescript-eslint/no-explicit-any': 'off',
      '@typescript-eslint/no-require-imports': 'off',
      '@typescript-eslint/no-unused-vars': ['warn', { argsIgnorePattern: '^_', varsIgnorePattern: '^_' }],
      'no-empty': ['error', { allowEmptyCatch: true }],
      'no-undef': 'off',
    },
  },
)
