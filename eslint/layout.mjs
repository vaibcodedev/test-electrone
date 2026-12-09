// Where the layers of docs/architecture.md §3 live on disk. The ONE place to edit when folders are
// renamed: point `domainRoots` / `core` at the new names and drop `members` entries whose files have
// moved. Paths are repo-relative, POSIX, without extensions.

import { ALIAS_DIRS } from '../aliases.mjs'

export const CORE = '#core'

export const LAYOUT = {
  /** Import aliases as prefixes ({ '@/': 'src/renderer/src/' }), used to resolve `@/…` specifiers. */
  aliases: Object.fromEntries(
    Object.entries(ALIAS_DIRS).map(([name, dir]) => [`${name}/`, `${dir}/`])
  ),
  renderer: {
    root: 'src/renderer/src',
    /** Every child of these folders (a folder or a single file) is a domain. */
    domainRoots: ['domains'],
    /**
     * Shared core: must not import domains. `app` composes domains and is free. The one sanctioned way the core
     * reads domains is `registry/index.ts`: `import.meta.glob('../domains/*\/index.ts', { eager: true })` collects
     * the manifests. The glob has no static specifier, so these rules don't count it as an import; what a manifest
     * may import itself is limited in eslint/architecture.mjs (`no-restricted-imports` on `domains/*\/index.ts`).
     */
    core: ['api', 'components', 'hooks', 'lib', 'registry', 'stores'],
    /**
     * Children of a domain root that are not a domain of their own: part of another domain or of the core.
     */
    members: {}
  },
  main: {
    root: 'src/main',
    /** container/  (composition root) sits outside and may import every domain. */
    domainRoots: ['domains'],
    members: {
      'domains/context': CORE,
      'domains/crud': CORE,
      'domains/card-repeat': 'boards',
      'domains/checklist-seeds': 'checklists',
      'domains/english-session': 'english',
      'domains/freelance-seeds': 'freelance'
    }
  },
  shared: {
    root: 'src/shared',
    /** shared is the main↔renderer contract: it must not depend on either side. */
    forbidden: ['src/main', 'src/renderer', 'src/preload']
  },
  /**
   * Documented exceptions to «a domain does not import another domain»: only the public entry
   * (index) of the target, never a deep path. Format: '<side>:<from> -> <to>', each with a reason.
   */
  entryExceptions: [],
  /** Files exempt from the size and one-component rules, with the reason. */
  exempt: [
    // shadcn blocks: not refactored and not moved (docs/architecture.md §9).
    'src/renderer/src/components/ui/**',
    // Generated data (scripts/build-brand-icons.mjs): one glyph per line, not edited by hand.
    'src/**/*.generated.ts'
  ]
}
