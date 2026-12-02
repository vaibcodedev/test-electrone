// Where the layers of docs/architecture.md §3 live on disk. The ONE place to edit when stages 3–5
// (план.md §24) rename folders: point `domainRoots` / `core` at the new names and drop `members`
// entries whose files have moved. Paths are repo-relative, POSIX, without extensions.

import { ALIAS_DIRS } from '../aliases.mjs'

export const CORE = '#core'

export const LAYOUT = {
  /** Import aliases as prefixes ({ '@/': 'src/renderer/src/' }), used to resolve `@/…` specifiers. */
  aliases: Object.fromEntries(
    Object.entries(ALIAS_DIRS).map(([name, dir]) => [`${name}/`, `${dir}/`])
  ),
  renderer: {
    root: 'src/renderer/src',
    /** Every child of these folders (a folder or a single file) is a domain. Target: ['domains']. */
    domainRoots: ['modules', 'features'],
    /** Shared core: must not import domains. Target adds 'registry'. `app` composes domains and is free. */
    core: ['api', 'components', 'hooks', 'lib', 'stores'],
    /**
     * Children of a domain root that are not a domain of their own: part of another domain or of the core.
     * record-menu and text-menu are core infrastructure (they move to components/common at stage 3).
     */
    members: {
      'features/record-menu': CORE,
      'features/text-menu': CORE,
      'features/route-error': CORE,
      'features/settings-page': 'settings',
      'features/extension-pair-dialog': 'settings',
      'features/command-palette': 'search',
      'features/short-title': CORE,
      'features/shortcuts-dialog': CORE,
      'features/tags-page': 'tags',
      'features/trash-page': 'trash'
    }
  },
  main: {
    root: 'src/main',
    /** Target: ['domains']. container.ts (composition root) sits outside and may import every domain. */
    domainRoots: ['modules'],
    members: {
      'modules/context': CORE,
      'modules/crud': CORE,
      'modules/card-repeat': 'boards',
      'modules/checklist-seeds': 'checklists',
      'modules/english-session': 'english',
      'modules/freelance-seeds': 'freelance'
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
    'src/renderer/src/components/ui/**'
  ]
}
