// move.mjs: keep-paths (the 'src/…' strings below are fixtures, not references)
import { describe, expect, it } from 'vitest'
import {
  KEEP_PATHS,
  aliasesFromPaths,
  findSpecifiers,
  mapPath,
  rewriteFile,
  rewriteSuppressions,
  rewriteText
} from '../../scripts/move-lib.mjs'

const aliases = aliasesFromPaths({
  '@/*': ['./src/renderer/src/*'],
  '@shared/*': ['./src/shared/*'],
  '@main/*': ['./src/main/*']
}) as Record<string, string>

type Move = { from: string; to: string }
interface MoveContext {
  moves: Move[]
  aliases: Record<string, string>
  exists: (p: string) => boolean
  isDir: (p: string) => boolean
}

/** A tiny virtual repo: file paths, folders derived from them. */
function ctxFor(files: string[], moves: Move[]): MoveContext {
  const fileSet = new Set(files)
  const dirs = new Set(
    files.flatMap((f) =>
      f
        .split('/')
        .slice(0, -1)
        .map((_, i, a) => a.slice(0, i + 1).join('/'))
    )
  )
  return {
    moves,
    aliases,
    exists: (p: string) => fileSet.has(p) || dirs.has(p),
    isDir: (p: string) => dirs.has(p)
  }
}

const FILES = [
  'src/renderer/src/lib/limits.ts',
  'src/renderer/src/lib/format.ts',
  'src/renderer/src/modules/notes/index.tsx',
  'src/renderer/src/modules/notes/note-card.tsx',
  'src/renderer/src/modules/finance/plans/use-forecast.ts',
  'src/renderer/src/modules/finance/plans/options.worker.ts',
  'src/shared/url.ts',
  'src/main/core/logger.ts',
  'tests/unit/support/electron-mock.ts'
]

describe('move: aliases and paths', () => {
  it('reads tsconfig paths as prefixes', () => {
    expect(aliases).toEqual({
      '@/': 'src/renderer/src/',
      '@shared/': 'src/shared/',
      '@main/': 'src/main/'
    })
  })

  it('maps a file and everything inside a moved folder', () => {
    const moves = [{ from: 'src/renderer/src/modules/notes', to: 'src/renderer/src/domains/notes' }]
    expect(mapPath('src/renderer/src/modules/notes/index.tsx', moves)).toBe(
      'src/renderer/src/domains/notes/index.tsx'
    )
    expect(mapPath('src/renderer/src/modules/notes-x/a.ts', moves)).toBe(
      'src/renderer/src/modules/notes-x/a.ts'
    )
  })
})

describe('move: finding specifiers', () => {
  it('sees imports, re-exports, import(), import type, vi.mock, glob, URL and repo paths', () => {
    const text = [
      "import { a } from './a'",
      "export * from '@/lib/b'",
      "export { c } from '../c'",
      "const m = await import('@shared/url')",
      "type T = import('@main/core/logger').Log",
      "vi.mock('@main/core/logger', async () => (await import('./support/electron-mock')).loggerMock)",
      "const g = import.meta.glob('../../src/shared/domain/*.ts')",
      "const w = new URL('./worker.ts', import.meta.url)",
      "const dir = resolve('src/main/db/migrations')",
      "const text = 'just words'"
    ].join('\n')
    const kinds = findSpecifiers(text, 'tests/unit/x.test.ts').map((s) => `${s.kind}:${s.value}`)
    expect(kinds).toEqual([
      'module:./a',
      'module:@/lib/b',
      'module:../c',
      'module:@shared/url',
      'module:@main/core/logger',
      'module:@main/core/logger',
      'module:./support/electron-mock',
      'glob:../../src/shared/domain/*.ts',
      'url:./worker.ts',
      'repo:src/main/db/migrations'
    ])
  })
})

describe('move: rewriting a file', () => {
  it('keeps the alias when the target stays under it', () => {
    const ctx = ctxFor(FILES, [
      { from: 'src/renderer/src/lib/limits.ts', to: 'src/renderer/src/lib/forms/limits.ts' }
    ])
    const out = rewriteFile(
      "import { limitsOf } from '@/lib/limits'\n",
      'src/renderer/src/modules/notes/index.tsx',
      ctx
    )
    expect(out?.text).toBe("import { limitsOf } from '@/lib/forms/limits'\n")
  })

  it('rewrites relative imports both into and out of a moved folder', () => {
    const moves = [{ from: 'src/renderer/src/modules/notes', to: 'src/renderer/src/domains/notes' }]
    const ctx = ctxFor(FILES, moves)
    // A file inside the moved folder: its sibling import stays, its import out of the folder changes.
    const inside = rewriteFile(
      "import { NoteCard } from './note-card'\nimport { fmt } from '../../lib/format'\n",
      'src/renderer/src/modules/notes/index.tsx',
      ctx
    )
    // Same depth after the move, so nothing changes: rewriteFile reports no change at all.
    expect(inside).toBeNull()
    // A file outside: folder (index) import keeps pointing at the folder.
    const outside = rewriteFile(
      "import { notes } from '../modules/notes'\n",
      'src/renderer/src/lib/format.ts',
      ctx
    )
    expect(outside?.text).toBe("import { notes } from '../domains/notes'\n")
  })

  it('recomputes relative paths of a moved file to files that stay', () => {
    const moves = [
      {
        from: 'src/renderer/src/modules/notes/note-card.tsx',
        to: 'src/renderer/src/components/common/note-card.tsx'
      }
    ]
    const ctx = ctxFor(FILES, moves)
    const out = rewriteFile(
      "import { fmt } from '../../lib/format'\nimport x from './index'\n",
      'src/renderer/src/modules/notes/note-card.tsx',
      ctx
    )
    expect(out?.text).toBe(
      "import { fmt } from '../../lib/format'\nimport x from '../../modules/notes/index'\n"
    )
  })

  it('keeps ?worker suffixes and explicit extensions', () => {
    const moves = [
      {
        from: 'src/renderer/src/modules/finance/plans',
        to: 'src/renderer/src/domains/finance/plans'
      }
    ]
    const ctx = ctxFor(FILES, moves)
    const out = rewriteFile(
      "import W from './plans/options.worker?worker'\nimport u from './plans/use-forecast.ts'\n",
      'src/renderer/src/modules/finance/x.ts',
      ctx
    )
    expect(out?.text).toBe(
      "import W from '../../domains/finance/plans/options.worker?worker'\nimport u from '../../domains/finance/plans/use-forecast.ts'\n"
    )
  })

  it('falls back to a relative path when the alias no longer covers the target', () => {
    const ctx = ctxFor(FILES, [{ from: 'src/shared/url.ts', to: 'src/main/core/url.ts' }])
    const out = rewriteFile(
      "import { hostOf } from '@shared/url'\n",
      'src/main/core/logger.ts',
      ctx
    )
    expect(out?.text).toBe("import { hostOf } from './url'\n")
  })

  it('updates test mocks, globs and repo-relative path strings', () => {
    const moves = [
      { from: 'src/main/core/logger.ts', to: 'src/main/core/log/logger.ts' },
      { from: 'src/shared/url.ts', to: 'src/shared/common/url.ts' }
    ]
    const ctx = ctxFor([...FILES, 'tests/unit/x.test.ts'], moves)
    const out = rewriteFile(
      [
        "vi.mock('@main/core/logger', () => ({}))",
        "import { hostOf } from '../../src/shared/url'",
        "const file = resolve('src/shared/url.ts')"
      ].join('\n'),
      'tests/unit/x.test.ts',
      ctx
    )
    expect(out?.text).toBe(
      [
        "vi.mock('@main/core/log/logger', () => ({}))",
        "import { hostOf } from '../../src/shared/common/url'",
        "const file = resolve('src/shared/common/url.ts')"
      ].join('\n')
    )
  })

  it('leaves path strings alone in files marked keep-paths, imports still move', () => {
    const ctx = ctxFor(FILES, [{ from: 'src/shared/url.ts', to: 'src/shared/common/url.ts' }])
    const text = `// ${KEEP_PATHS}\nimport { hostOf } from '@shared/url'\nconst f = 'src/shared/url.ts'\n`
    expect(rewriteFile(text, 'tests/unit/x.test.ts', ctx)?.text).toBe(
      `// ${KEEP_PATHS}\nimport { hostOf } from '@shared/common/url'\nconst f = 'src/shared/url.ts'\n`
    )
  })

  it('leaves packages and unrelated files alone', () => {
    const ctx = ctxFor(FILES, [{ from: 'src/shared/url.ts', to: 'src/shared/common/url.ts' }])
    expect(
      rewriteFile(
        "import { z } from 'zod'\nimport x from '@/lib/format'\n",
        'src/renderer/src/lib/limits.ts',
        ctx
      )
    ).toBeNull()
  })
})

describe('move: configs and suppressions', () => {
  const moves = [{ from: 'src/renderer/src/lib', to: 'src/renderer/src/api' }]

  it('rewrites whole path segments in JSON configs, alias forms too', () => {
    const json =
      '{ "utils": "@/lib/utils", "x": "src/renderer/src/lib", "y": "src/renderer/src/library" }'
    expect(rewriteText(json, moves, aliases)?.text).toBe(
      '{ "utils": "@/api/utils", "x": "src/renderer/src/api", "y": "src/renderer/src/library" }'
    )
  })

  it('moves eslint-suppressions.json keys with their files', () => {
    const json = JSON.stringify(
      { 'src/renderer/src/lib/a.ts': { 'max-lines': { count: 1 } } },
      null,
      2
    )
    expect(JSON.parse(rewriteSuppressions(json, moves) ?? '{}')).toEqual({
      'src/renderer/src/api/a.ts': { 'max-lines': { count: 1 } }
    })
    expect(rewriteSuppressions(json, [{ from: 'src/main', to: 'src/core' }])).toBeNull()
  })
})
