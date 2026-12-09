/**
 * «Відкрити в редакторі» / «Термінал тут»: the folder path goes through a shell (cmd.exe, `wt`), so only letters,
 * digits and plain punctuation pass — `;` would split `wt`'s arguments, `% & ^ "` are read by cmd.exe. A drive root
 * keeps its closing quote (`D:\.`).
 */
import { describe, expect, it } from 'vitest'
import type { Outside } from '@main/core/outside'
import { UserError } from '@main/core/util'
import { launchPath, openFolderIn, UNSAFE_PATH_MESSAGE } from '@main/domains/dev-projects/open-in'
import { noOutside } from './support/outside'

function recorder(): { outside: Outside; commands: string[] } {
  const commands: string[] = []
  return { outside: { ...noOutside, runDetached: (c) => void commands.push(c) }, commands }
}

describe('openFolderIn', () => {
  it.each([
    'C:\\code\\x;calc',
    'C:\\a"b',
    'C:\\100%',
    'C:\\a&b',
    'C:\\a^b',
    'C:\\a|b',
    'C:\\a!b',
    'C:\\a$b'
  ])('refuses %s for an editor and a terminal, nothing starts', (path) => {
    for (const target of ['vscode', 'cursor', 'terminal'] as const) {
      const { outside, commands } = recorder()
      expect(() => openFolderIn(outside, path, target, () => undefined)).toThrow(UserError)
      expect(() => openFolderIn(outside, path, target, () => undefined)).toThrow(
        UNSAFE_PATH_MESSAGE
      )
      expect(commands).toEqual([])
    }
  })

  it('lets Cyrillic, brackets and plain punctuation through, quoted', () => {
    const path = "C:\\Проєкти\\Сайт (нова) [v2] ~1, ґанок=@+'їжа'.d_e-f"
    const { outside, commands } = recorder()
    openFolderIn(outside, path, 'vscode', () => undefined)
    expect(commands).toEqual([`code "${path}"`])
  })

  it.runIf(process.platform === 'win32')(
    'opens a terminal in a drive root without breaking the quote',
    () => {
      const { outside, commands } = recorder()
      openFolderIn(outside, 'D:\\', 'terminal', () => undefined)
      expect(commands).toEqual(['wt -d "D:\\."'])
    }
  )

  it('«Папка» goes to Explorer as is (no shell)', async () => {
    const opened: string[] = []
    openFolderIn(
      { ...noOutside, openPath: async (p) => (opened.push(p), '') },
      'C:\\a;b',
      'folder',
      () => undefined
    )
    expect(opened).toEqual(['C:\\a;b'])
  })
})

describe('launchPath', () => {
  it('drops a trailing separator; a bare drive becomes «D:\\.»', () => {
    expect(launchPath('C:\\code\\vault\\')).toBe('C:\\code\\vault')
    expect(launchPath('D:\\')).toBe('D:\\.')
    expect(launchPath('D:')).toBe('D:\\.')
    expect(launchPath('/home/me/p/')).toBe('/home/me/p')
  })
})
