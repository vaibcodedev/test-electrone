/**
 * What restore refuses before touching the current data, and the «backup from another computer» notice
 * (`restoreSecretsNotice`): a newer backup, a broken database inside, secrets that this computer can't open.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { mkdirSync, readFileSync, writeFileSync } from 'fs'
import { join } from 'path'
import { AppPaths } from '@main/core/paths'
import { ConfigStore } from '@main/core/config-store'
import { EventBus } from '@main/core/event-bus'
import { BackupService } from '@main/services/backup-service'
import { unzipAsync, zipAsync } from '@main/core/zip'
import { openVault, type Vault } from './support/vault'
import { noOutside } from './support/outside'

vi.mock('electron', async () => {
  const { electronMock } = await import('./support/electron-mock')
  return {
    ...electronMock,
    BrowserWindow: { getAllWindows: () => [], getFocusedWindow: () => null },
    Notification: { isSupported: () => false },
    dialog: { showMessageBox: async () => ({ response: 0 }) }
  }
})
vi.mock('@main/core/logger', async () => (await import('./support/electron-mock')).loggerMock)

let v: Vault
let paths: AppPaths
let config: ConfigStore

const opts = (secrets?: {
  decrypt(s: string): string
}): ConstructorParameters<typeof BackupService>[5] =>
  ({ folderCopies: true, outside: noOutside, secrets }) as never

const service = (secrets?: { decrypt(s: string): string }): BackupService =>
  new BackupService(v.db, paths, config, v.search, new EventBus(), opts(secrets))

beforeEach(() => {
  v = openVault()
  paths = new AppPaths(v.dir)
  config = new ConfigStore(join(v.dir, 'config.json'))
})
afterEach(() => {
  config.flush()
  v.close()
})

/** A backup made now, rewritten by `edit` (the manifest or the database inside), saved as a new file. */
async function tampered(
  edit: (files: Record<string, Uint8Array>) => void,
  name = 'tampered.vaultbak'
): Promise<string> {
  const made = await service().create({ saveAs: false })
  const files = await unzipAsync(readFileSync(made!.path))
  edit(files)
  mkdirSync(v.dir, { recursive: true })
  const out = join(v.dir, name)
  writeFileSync(out, await zipAsync(files))
  return out
}

const setManifest = (files: Record<string, Uint8Array>, patch: object): void => {
  const m = JSON.parse(new TextDecoder().decode(files['manifest.json'])) as object
  files['manifest.json'] = new TextEncoder().encode(JSON.stringify({ ...m, ...patch }))
}

describe('restore refuses before touching the data', () => {
  it('a backup made by a newer Vault is refused with its version named', async () => {
    const file = await tampered((f) => setManifest(f, { appVersion: '99.0.0' }))
    await expect(service().restore(file)).rejects.toThrow(/новішою версією Vault \(99\.0\.0\)/)
  })

  it('a backup of the same or an older version is accepted', async () => {
    v.boards.createBoard({ title: 'З бекапу' })
    const file = await tampered((f) => setManifest(f, { appVersion: '0.0.0' }))
    v.boards.createBoard({ title: 'Після' })
    await expect(service().restore(file)).resolves.toBe(true)
    expect(v.boards.listBoards().map((b) => b.title)).toEqual(['З бекапу'])
  })

  it('an unknown format is refused', async () => {
    const file = await tampered((f) => setManifest(f, { format: 'something-else' }))
    await expect(service().restore(file)).rejects.toThrow('Невідомий формат бекапу')
  })

  it('a database in the backup that fails the check is refused, the current one stays', async () => {
    v.boards.createBoard({ title: 'Живе' })
    const file = await tampered((f) => {
      f['vault.db'] = new TextEncoder().encode('this is not a sqlite file '.repeat(200))
    })
    await expect(service().restore(file)).rejects.toThrow('База в бекапі пошкоджена')
    expect(v.boards.listBoards().map((b) => b.title)).toEqual(['Живе'])
  })

  it('an archive entry that climbs out of the files folder is skipped', async () => {
    const file = await tampered((f) => {
      f['files/../../evil.txt'] = new TextEncoder().encode('x')
      f['files/ok/a.txt'] = new TextEncoder().encode('fine')
    })
    await service().restore(file)
    expect(readFileSync(join(paths.filesDir, 'ok', 'a.txt'), 'utf8')).toBe('fine')
    expect(() => readFileSync(join(paths.filesDir, '..', 'evil.txt'))).toThrow()
  })
})

describe('«backup from another computer»', () => {
  async function withSecret(): Promise<void> {
    const c = await v.api.clients.create({ name: 'Марта' })
    await v.crm
      .credentialsApi()
      .create({ kind: 'account', clientId: c.id, label: 'Хостинг', secret: 'pw' })
    v.db.sqlite.prepare("UPDATE credentials SET secret = 'enc:sealed'").run()
  }

  it('a secret this computer can’t open raises the notice', async () => {
    await withSecret()
    const file = await tampered(() => {})
    const refuses = {
      decrypt: (): string => {
        throw new Error('other computer')
      }
    }
    await service(refuses).restore(file)
    expect(config.restoreSecretsNotice).toBe(true)
  })

  it('secrets that all open leave the notice off', async () => {
    await withSecret()
    const file = await tampered(() => {})
    await service({ decrypt: (s) => s }).restore(file)
    expect(config.restoreSecretsNotice).toBe(false)
  })

  it('a backup with nothing encrypted leaves the notice off', async () => {
    const file = await tampered(() => {})
    const refuses = {
      decrypt: (): string => {
        throw new Error('other computer')
      }
    }
    await service(refuses).restore(file)
    expect(config.restoreSecretsNotice).toBe(false)
  })

  it('the notice can be dismissed through the API', async () => {
    config.restoreSecretsNotice = true
    const api = service().api({} as never)
    expect(await api.secretsNotice()).toBe(true)
    await api.dismissSecretsNotice()
    expect(await api.secretsNotice()).toBe(false)
  })
})
