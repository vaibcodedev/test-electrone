// `npm run lint:arch`: only the architecture and UI rules (fast, and green while the rest of `npm run lint`
// still has old style debt). Patterns resolve from the working directory: run from the repo root.
import { defineConfig } from 'eslint/config'
import tseslint from '@electron-toolkit/eslint-config-ts'
import eslintPluginReactHooks from 'eslint-plugin-react-hooks'
import { architecture } from './architecture.mjs'
import { uiRules } from './ui-rules.mjs'

export default defineConfig(
  { ignores: ['**/node_modules', '**/dist', '**/out'] },
  {
    files: ['src/**/*.{ts,tsx,mts}'],
    // Registered (rules stay off) so `eslint-disable` comments for them in the sources resolve.
    plugins: { '@typescript-eslint': tseslint.plugin, 'react-hooks': eslintPluginReactHooks },
    languageOptions: {
      parser: tseslint.parser,
      parserOptions: { ecmaFeatures: { jsx: true }, sourceType: 'module' }
    },
    linterOptions: { reportUnusedDisableDirectives: 'off' }
  },
  architecture,
  uiRules
)
