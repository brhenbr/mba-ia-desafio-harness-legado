// Gates G2 (lint), G5 (env só em config/) e G12 (sem endereço fixo). Ver docs/adr/0007.
// Nenhum arquivo de api/src ou web/src é ignorado. A única exceção é config/, que é a que define as regras G5 e G12.
import js from '@eslint/js'
import globals from 'globals'
import tseslint from 'typescript-eslint'
import balcao from './harness/eslint/plugin.mjs'

export default tseslint.config(
  { ignores: ['**/node_modules/**', '**/dist/**'] },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    linterOptions: { reportUnusedDisableDirectives: 'error' },
    rules: {
      '@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_', caughtErrors: 'all' }],
      '@typescript-eslint/no-explicit-any': 'error',
    },
  },
  { files: ['api/**/*.ts'], languageOptions: { globals: globals.node } },
  { files: ['web/**/*.{ts,tsx}'], languageOptions: { globals: { ...globals.browser, ...globals.node } } },
  {
    files: ['api/src/**/*.ts', 'web/src/**/*.{ts,tsx}'],
    ignores: ['**/config/**'],
    plugins: { balcao },
    rules: {
      'balcao/g5-env-so-em-config': 'error',
      'balcao/g12-sem-endereco-fixo': 'error',
    },
  },
)
