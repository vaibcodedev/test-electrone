import { readFileSync } from 'node:fs'
import ts from 'typescript'
import { describe, expect, it } from 'vitest'
import { ALIAS_DIRS } from '../../aliases.mjs'
import { LAYOUT } from '../../eslint/layout.mjs'
import { aliasesFromPaths } from '../../scripts/move-lib.mjs'

/** `paths` of a tsconfig as { '@/': 'src/renderer/src/' }. */
function pathsOf(file: string): Record<string, string> {
  const { config } = ts.parseConfigFileTextToJson(file, readFileSync(file, 'utf8'))
  return aliasesFromPaths(config.compilerOptions.paths) as Record<string, string>
}

const asPrefixes = (names: (keyof typeof ALIAS_DIRS)[]): Record<string, string> =>
  Object.fromEntries(names.map((n) => [`${n}/`, `${ALIAS_DIRS[n]}/`]))

describe('import aliases stay the same everywhere', () => {
  it('tsconfig paths match aliases.ts (bundlers, vitest, Storybook)', () => {
    expect(pathsOf('tsconfig.web.json')).toEqual(asPrefixes(['@', '@shared']))
    expect(pathsOf('tsconfig.node.json')).toEqual(asPrefixes(['@shared', '@main']))
    expect(pathsOf('tsconfig.test.json')).toEqual(asPrefixes(['@', '@shared', '@main']))
    expect(pathsOf('tsconfig.json')).toEqual(asPrefixes(['@', '@shared']))
  })

  it('the architecture lint resolves the same aliases', () => {
    expect(LAYOUT.aliases).toEqual(asPrefixes(['@', '@shared', '@main']))
  })
})
