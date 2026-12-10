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
    files: ['src/renderer/**/*.{ts,tsx}', 'src/mobile/**/*.{ts,tsx}'],
    ignores: LAYOUT.exempt,
    plugins: { vault },
    rules: {
      'vault/one-component-per-file': 'error'
    }
  },
  {
    // Domain manifests are read eagerly by registry/index.ts (import.meta.glob), so they sit in the entry chunk:
    // a static import of views/components would pull page code into it, one of @/registry would make a cycle.
    // Pages and components come in through `import('./views')` (dynamic imports are not checked here).
    files: [`${LAYOUT.renderer.root}/domains/*/index.ts`],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              regex: String.raw`^(?!(@/registry/types|lucide-react)$|\./model/|@shared/)`,
              message:
                'A domain manifest imports only @/registry/types, ./model/*, @shared/* and lucide-react; load views and components with import().'
            }
          ]
        }
      ]
    }
  }
]
