import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { readHandoff, withPassArgs } from '../../scripts/dev-relaunch.mjs'
import { devPassArgs } from '../../src/main/core/profile'

describe('dev restart for «Тестовий режим»', () => {
  it('withPassArgs: replaces what goes to Electron, keeps the electron-vite flags', () => {
    expect(withPassArgs(['dev'], ['--vault-sandbox'])).toEqual(['dev', '--', '--vault-sandbox'])
    expect(withPassArgs(['dev', '--', '--vault-sandbox', '--vault-sandbox-seed=many'], [])).toEqual(
      ['dev']
    )
    expect(withPassArgs(['dev', '--host', '--', '--a'], ['--b', '--c'])).toEqual([
      'dev',
      '--host',
      '--',
      '--b',
      '--c'
    ])
  })

  it('devPassArgs: only flags, never the app path', () => {
    expect(devPassArgs(['.', '--user-data-dir=/tmp/x', '--vault-sandbox'])).toEqual([
      '--user-data-dir=/tmp/x',
      '--vault-sandbox'
    ])
  })

  it('readHandoff: the arguments, or null for a missing or foreign file', () => {
    const dir = mkdtempSync(join(tmpdir(), 'vault-dr-'))
    try {
      const file = join(dir, 'h.json')
      expect(readHandoff(file)).toBeNull()
      writeFileSync(file, JSON.stringify({ args: ['--vault-sandbox'] }))
      expect(readHandoff(file)).toEqual(['--vault-sandbox'])
      writeFileSync(file, JSON.stringify({ args: [1] }))
      expect(readHandoff(file)).toBeNull()
      writeFileSync(file, 'not json')
      expect(readHandoff(file)).toBeNull()
    } finally {
      rmSync(dir, { recursive: true, force: true })
    }
  })
})
