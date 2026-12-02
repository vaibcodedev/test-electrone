import { defineConfig } from 'eslint/config'
import tseslint from '@electron-toolkit/eslint-config-ts'
import eslintConfigPrettier from '@electron-toolkit/eslint-config-prettier'
import eslintPluginReact from 'eslint-plugin-react'
import eslintPluginReactHooks from 'eslint-plugin-react-hooks'
import eslintPluginReactRefresh from 'eslint-plugin-react-refresh'
import globals from 'globals'
import { architecture } from './eslint/architecture.mjs'

export default defineConfig(
  { ignores: ['**/node_modules', '**/dist', '**/out', '.agents', '.claude'] },
  tseslint.configs.recommended,
  eslintPluginReact.configs.flat.recommended,
  eslintPluginReact.configs.flat['jsx-runtime'],
  {
    settings: {
      react: {
        version: 'detect'
      }
    }
  },
  {
    files: ['**/*.{ts,tsx}'],
    plugins: {
      'react-hooks': eslintPluginReactHooks,
      'react-refresh': eslintPluginReactRefresh
    },
    rules: {
      ...eslintPluginReactHooks.configs.recommended.rules,
      ...eslintPluginReactRefresh.configs.vite.rules,
      // freshOnOpen (components/common/fresh-on-open) wraps a dialog component: its result is a component too.
      'react-refresh/only-export-components': [
        'error',
        { allowConstantExport: true, allowCompoundComponents: true, extraHOCs: ['freshOnOpen'] }
      ]
    }
  },
  {
    // The Chrome extension is plain browser JavaScript: chrome.* globals, no TypeScript return types.
    files: ['extension/**/*.js'],
    languageOptions: { globals: { ...globals.browser, ...globals.webextensions } },
    rules: { '@typescript-eslint/explicit-function-return-type': 'off' }
  },
  {
    // Lint tooling and the move script: plain JavaScript modules.
    files: ['eslint/**/*.mjs', 'scripts/move*.mjs'],
    rules: { '@typescript-eslint/explicit-function-return-type': 'off' }
  },
  // Layer dependencies, file size, one component per file (docs/architecture.md §3, §6).
  architecture,
  eslintConfigPrettier
)
