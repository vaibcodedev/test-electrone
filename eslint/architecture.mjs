// Architecture rules (docs/architecture.md §3, §6) as flat-config objects. Part of `npm run lint`
// (eslint.config.mjs) and of `npm run lint:arch` (eslint/arch.config.mjs, these rules only).
// Today's violations are listed in eslint-suppressions.json: the list may only shrink.
import vault from './plugin.mjs'
import { LAYOUT } from './layout.mjs'

const SRC = 'src/**/*.{ts,tsx,mts}'

export const MAX_LINES = 300

export const architecture = [
  {
    files: [SRC],
    plugins: { vault },
    rules: {
      'vault/no-cross-domain': 'error',
      'vault/core-no-domain': 'error',
      'vault/shared-isolated': 'error'
    }
  },
  {
    files: [SRC],
    ignores: LAYOUT.exempt,
    plugins: { vault },
    rules: {
      'max-lines': ['error', { max: MAX_LINES, skipBlankLines: false, skipComments: false }]
    }
  },
  {
    files: ['src/renderer/**/*.{ts,tsx}'],
    ignores: LAYOUT.exempt,
    plugins: { vault },
    rules: {
      'vault/one-component-per-file': 'error'
    }
  }
]
