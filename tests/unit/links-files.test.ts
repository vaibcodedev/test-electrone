/** Links and attachments on a real database: nothing attaches to a record that is gone. */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { existsSync, readdirSync, writeFileSync } from 'fs'
import { join } from 'path'
import { NotFoundError } from '@main/core/util'
import { isExecutableFile } from '@shared/executable-files'
import { noOutside } from './support/outside'
import { openVault, type Vault } from './support/vault'

vi.mock('electron', async () => (await import('./support/electron-mock')).electronMock)
vi.mock('@main/core/logger', async () => (await import('./support/electron-mock')).loggerMock)

let v: Vault
beforeEach(() => {
  v = openVault()
})
afterEach(() => v.close())

describe('links and files of a record in the trash', () => {
  it('a link to a record in the trash is refused', async () => {
    const a = await v.api.boards.create({ title: 'A' })
    const b = await v.api.boards.create({ title: 'B' })
    await v.api.boards.remove(b.id)
    expect(() =>
      v.links.create({ fromType: 'board', fromId: a.id, toType: 'board', toId: b.id })
    ).toThrow(/не знайдено/)
  })

  it('a file is not copied for a record in the trash', async () => {
    const b = await v.api.boards.create({ title: 'B' })
    await v.api.boards.remove(b.id)
    const source = join(v.dir, 'notes.txt')
    writeFileSync(source, 'x')
    await expect(
      v.m.attachments.add({ type: 'board', id: b.id }, { kind: 'path', path: source })
    ).rejects.toThrow(NotFoundError)
    const filesDir = join(v.dir, 'files')
    expect(existsSync(filesDir) ? readdirSync(filesDir) : []).toEqual([])
  })
})

describe('opening an attached file', () => {
  it('a program or a script is not started, a document is', async () => {
    const opened = vi.spyOn(noOutside, 'openPath')
    const b = await v.api.boards.create({ title: 'B' })
    const attach = async (name: string): Promise<{ id: string; path: string }> => {
      const source = join(v.dir, name)
      writeFileSync(source, 'x')
      return v.m.attachments.add({ type: 'board', id: b.id }, { kind: 'path', path: source })
    }
    for (const name of ['setup.exe', 'run.BAT', 'link.lnk', 'tool.js', 'fix.reg']) {
      const f = await attach(name)
      await expect(v.m.attachments.open(f.id)).rejects.toThrow(/не відкриває програми/)
      await expect(v.m.attachments.api().openPath(f.path)).rejects.toThrow(/не відкриває/)
    }
    expect(opened).not.toHaveBeenCalled()
    await v.m.attachments.open((await attach('notes.txt')).id)
    expect(opened).toHaveBeenCalledTimes(1)
  })

  it('the extension decides, with Windows trailing dots and spaces ignored', () => {
    expect(isExecutableFile('2026/12/abc.exe')).toBe(true)
    expect(isExecutableFile('C:\\x\\a.PS1')).toBe(true)
    expect(isExecutableFile('evil.exe. .')).toBe(true)
    expect(isExecutableFile('a.exe.txt')).toBe(false)
    expect(isExecutableFile('README')).toBe(false)
    expect(isExecutableFile('photo.png')).toBe(false)
  })
})
