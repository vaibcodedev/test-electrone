/** Automated runs never act outside the app, and nothing in main goes around the one place that decides it. */
import { afterEach, describe, expect, it, vi } from 'vitest'
import { readdirSync, readFileSync } from 'fs'
import { join, resolve, sep } from 'path'
import { createOutside } from '@main/system/outside'

const calls = vi.hoisted(() => ({ shell: [] as string[], events: [] as unknown[][] }))

vi.mock('electron', () => ({
  app: { isPackaged: false, emit: (...args: unknown[]) => calls.events.push(args) },
  shell: {
    openExternal: async (url: string) => void calls.shell.push(url),
    openPath: async (path: string) => {
      calls.shell.push(path)
      return ''
    },
    showItemInFolder: (path: string) => void calls.shell.push(path)
  }
}))
vi.mock('@main/core/logger', async () => (await import('./support/electron-mock')).loggerMock)

afterEach(() => {
  vi.unstubAllEnvs()
  calls.shell.length = 0
  calls.events.length = 0
})

async function askAll(): Promise<void> {
  const outside = createOutside()
  await outside.openExternal('https://example.com')
  await outside.openPath('/tmp/data')
  outside.showItemInFolder('/tmp/data/a.png')
}

describe('createOutside', () => {
  it('an automated run only reports what was asked', async () => {
    vi.stubEnv('VAULT_NO_NOTIFY', '1')
    vi.stubEnv('VAULT_SHOW_WINDOWS', '')
    await askAll()
    const outside = createOutside()
    expect(await outside.openChromeExtensions()).toBe(true)
    outside.runDetached('code /tmp/data')
    expect(await outside.ssh.spawn?.({ file: 'wt', args: [], hidden: false, waitExit: true })).toBe(
      0
    )
    expect(calls.shell).toEqual([])
    expect(calls.events.map((e) => e[1])).toEqual([
      'openExternal',
      'openPath',
      'showItemInFolder',
      'openChromeExtensions',
      'runDetached',
      'terminal'
    ])
  })

  it('a watched run (VAULT_SHOW_WINDOWS) stays silent too: it would open the real editor and Explorer', async () => {
    vi.stubEnv('VAULT_NO_NOTIFY', '1')
    vi.stubEnv('VAULT_SHOW_WINDOWS', '1')
    await askAll()
    expect(calls.shell).toEqual([])
    expect(calls.events.map((e) => e[1])).toEqual(['openExternal', 'openPath', 'showItemInFolder'])
  })

  it('an ordinary run reaches the system', async () => {
    vi.stubEnv('VAULT_NO_NOTIFY', '')
    await askAll()
    expect(calls.shell).toEqual(['https://example.com', '/tmp/data', '/tmp/data/a.png'])
    expect(calls.events).toEqual([])
  })
})

it('main reaches electron’s shell only through system/outside.ts', () => {
  const root = resolve('src/main')
  const direct = readdirSync(root, { recursive: true, encoding: 'utf8' })
    .filter((f) => f.endsWith('.ts'))
    .filter((f) =>
      /import\s*\{[^}]*\bshell\b[^}]*\}\s*from 'electron'/.test(readFileSync(join(root, f), 'utf8'))
    )
    .map((f) => f.replaceAll(sep, '/'))
  expect(direct).toEqual(['system/outside.ts'])
})
