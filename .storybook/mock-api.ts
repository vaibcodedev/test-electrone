import type { VaultBridge } from '@shared/bridge'
import { settingsSchema } from '@shared/domain/system'

/** Reads that return a list: the renderer expects an array there, not `null`. */
const LIST_LIKE = /^(list|search|recent|palette|folders|companies|boards|resumes|questions|topics)$/

/** Reads with their own name that also return a list (`ns.method`). */
const LIST_PATHS = new Set([
  'pins.refs',
  'templates.situations',
  'jobs.followUps',
  'proposals.niches',
  'trash.impact'
])

function respond(path: string): unknown {
  const method = path.split('.')[1] ?? ''
  if (path === 'settings.get') {
    const dark = document.documentElement.classList.contains('dark')
    return { ...settingsSchema.parse({}), theme: dark ? 'dark' : 'light' }
  }
  // No timer runs; a record has no time yet (the section reads the numbers, not `null`).
  if (path === 'timer.running') return null
  if (path === 'timer.summary') return { totalMinutes: 0, billableMinutes: 0, count: 0 }
  return LIST_LIKE.test(method) || LIST_PATHS.has(path) ? [] : null
}

/**
 * Stand-in for the preload bridge (`window.vault`): Storybook runs in a plain browser without Electron.
 * Every call succeeds with an empty answer, so a component that loads data renders its empty state and never throws.
 */
export const mockBridge: VaultBridge = {
  rpc: (path) => Promise.resolve({ ok: true, data: respond(path) }),
  on: () => () => undefined,
  pathForFile: () => '',
  platform: 'win32',
  profile: 'main'
}

export function installMockBridge(): void {
  window.vault = mockBridge
}
