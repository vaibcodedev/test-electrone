// Import aliases shared by every tool: electron-vite (main / preload / renderer), vitest, the
// architecture lint (eslint/layout.mjs) and, later, Storybook (`viteFinal`). tsconfig*.json `paths`
// repeat them for TypeScript; tests/unit/aliases.test.ts keeps both in sync. When a stage of
// план.md §24 renames a root, change it here and in tsconfig*.json.
import { resolve } from 'node:path'

/** Alias → repo-relative folder. */
export const ALIAS_DIRS = Object.freeze({
  '@': 'src/renderer/src',
  '@shared': 'src/shared',
  '@main': 'src/main'
})

/**
 * `resolve.alias` for the given aliases, as absolute paths from the working directory (the repo root).
 * @param {...('@' | '@shared' | '@main')} names
 * @returns {Record<string, string>}
 */
export function aliases(...names) {
  return Object.fromEntries(names.map((name) => [name, resolve(ALIAS_DIRS[name])]))
}
