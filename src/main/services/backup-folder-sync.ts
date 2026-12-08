import { app, dialog } from 'electron'
import { randomBytes } from 'crypto'
import { readFile } from 'fs/promises'
import { hostname } from 'os'
import { basename, dirname, join, resolve } from 'path'
import { log } from '../core/logger'
import type { BackupFolderInfo } from '@shared/domain/system'
import { showNotification } from '../core/notify'
import { openPathOrThrow } from '../core/open-path'
import { dayKey, now, UserError } from '../core/util'
import { BackupCheckError, readBackupFacts, verifyBackup, type BackupFacts } from './backup-verify'
import {
  assertUsableFolder,
  assertWritable,
  copyName,
  exists,
  folderErrorMessage,
  machineTag,
  removeOwnCopy,
  rotateCopies,
  writeCopy,
  type MachineTag
} from './backup-folder'
import { BackupRestore } from './backup-restore'
import { LocalSourceError, REGULAR, UNCHECKED_NOT_COPIED, UNCHECKED_REGULAR } from './backup-shared'

/** The backup folder chosen by the person: copies of this installation, kept in sync. */
export abstract class BackupFolderSync extends BackupRestore {
  /* ───────────── «Папка для копій» ───────────── */

  folderInfo(): BackupFolderInfo {
    const s = this.config.backupFolder
    return {
      path: s.path,
      lastOkAt: s.lastOkAt,
      lastError: s.lastError,
      enabled: this.opts.folderCopies
    }
  }

  /** Folders a copy must never go into (rotation there would be next to the live data). */
  private vaultDirs(): string[] {
    return [this.paths.dataDir, dirname(this.paths.configFile)]
  }

  private machine(): MachineTag {
    let id = this.config.backupFolder.machineId
    if (!id) {
      id = randomBytes(4).toString('hex')
      this.config.updateBackupFolder({ machineId: id })
    }
    return machineTag(this.opts.hostname ?? hostname(), id)
  }

  /** «Вибрати папку»: main's own dialog, then the same checks a copy runs; the newest backup goes there at once. */
  async chooseFolder(): Promise<BackupFolderInfo | null> {
    if (!this.opts.folderCopies)
      throw new UserError('У тестовому режимі копії в окрему папку вимкнено.')
    const res = await dialog.showOpenDialog(this.parent(), {
      title: 'Папка для копій бекапу',
      defaultPath: this.config.backupFolder.path ?? app.getPath('documents'),
      properties: ['openDirectory', 'createDirectory']
    })
    const dir = res.canceled ? undefined : res.filePaths[0]
    if (!dir) return null
    return this.useFolder(dir)
  }

  /** Separate from the dialog for the tests; never reachable by RPC with a path. */
  async useFolder(dir: string): Promise<BackupFolderInfo> {
    const abs = resolve(dir)
    await assertUsableFolder(abs, this.vaultDirs())
    try {
      await assertWritable(abs, this.machine())
    } catch (e) {
      log.warn('[backup] the chosen folder is not writable', abs, e)
      throw new UserError(folderErrorMessage(e, abs))
    }
    this.config.updateBackupFolder({ path: abs, lastOkAt: null, lastStamp: null, lastError: null })
    log.info('[backup] copies folder set', abs)
    void this.syncFolder('manual')
    return this.folderInfo()
  }

  /** Back to the default. Copies already in the folder stay where they are. */
  resetFolder(): BackupFolderInfo {
    this.config.updateBackupFolder({ path: null, lastOkAt: null, lastStamp: null, lastError: null })
    log.info('[backup] copies folder cleared')
    return this.folderInfo()
  }

  async openFolder(): Promise<void> {
    const dir = this.config.backupFolder.path
    if (!dir) throw new UserError('Папку для копій не вибрано')
    await openPathOrThrow(
      this.opts.outside,
      dir,
      'Не вдалося відкрити папку для копій — можливо, диск відключено'
    )
  }

  /**
   * Puts the newest regular backup into «Папка для копій», if it isn't there yet; never rejects. One job at a
   * time; a call while one runs is not dropped: the job runs once more afterwards (the folder may have changed, a
   * newer backup appeared), with «manual» if any caller asked for it. The promise settles after that rerun.
   */
  syncFolder(trigger: 'manual' | 'auto'): Promise<void> {
    if (!this.opts.folderCopies || !this.config.backupFolder.path) return Promise.resolve()
    if (this.folderJob) {
      this.folderRerun = this.folderRerun === 'manual' || trigger === 'manual' ? 'manual' : 'auto'
      return this.folderJob
    }
    this.folderJob = this.runFolderJobs(trigger).finally(() => {
      this.folderJob = null
    })
    return this.folderJob
  }

  private async runFolderJobs(first: 'manual' | 'auto'): Promise<void> {
    let next: 'manual' | 'auto' | null = first
    while (next) {
      this.folderRerun = null
      await this.copyToFolder(next)
      next = this.folderRerun
    }
  }

  private async copyToFolder(trigger: 'manual' | 'auto'): Promise<void> {
    const dir = this.config.backupFolder.path
    if (!dir) return
    const regular = this.list().filter(
      (b) => REGULAR.test(b.fileName) || UNCHECKED_REGULAR.test(b.fileName)
    )
    const newest = regular.find((b) => REGULAR.test(b.fileName))
    const stamp = newest && REGULAR.exec(newest.fileName)![1]
    // The folder may be changed or cleared while a copy runs: the result belongs to the folder it went to.
    const stillThere = (): boolean => this.config.backupFolder.path === dir
    // A newer backup that could not be checked is not copied: only checked copies go to the folder.
    if (regular[0] && regular[0] !== newest) {
      if (this.config.backupFolder.lastError?.message !== UNCHECKED_NOT_COPIED)
        this.folderFailed(new UserError(UNCHECKED_NOT_COPIED), dir, trigger)
      return
    }
    if (!newest || !stamp || this.config.backupFolder.lastStamp === stamp) return
    const tag = this.machine()
    const name = copyName(tag, stamp)
    try {
      await assertUsableFolder(dir, this.vaultDirs())
      const expected = await this.fromLocal(() => this.factsFor(newest.fileName, newest.path))
      // A copy already there (a quit between the rename and the check) is checked like a new one; a bad one goes.
      if ((await exists(join(dir, name))) && !(await this.copyIsGood(dir, name, expected))) {
        log.warn('[backup] an existing copy in the folder failed the check, writing it again', name)
        await removeOwnCopy(dir, tag, name)
      }
      if (!(await exists(join(dir, name)))) {
        await writeCopy(dir, name, await this.fromLocal(() => readFile(newest.path)))
        if (!(await this.copyIsGood(dir, name, expected))) {
          await removeOwnCopy(dir, tag, name).catch((re) =>
            log.warn('[backup] could not remove a bad copy', re)
          )
          throw new BackupCheckError(`the copy ${name} differs from its backup`)
        }
      }
      // Changed or cleared meanwhile: the folder left behind keeps all its copies.
      if (!stillThere()) return
      // Only after a good copy: a failed one never pushes an older good copy out.
      const removed = await rotateCopies(dir, tag, this.config.settings.backupFolderKeep)
      if (removed.length) log.info('[backup] copies folder rotation removed', removed)
      if (!stillThere()) return
      this.config.updateBackupFolder({ lastOkAt: now(), lastStamp: stamp, lastError: null })
      this.folderFailNotifiedDay = null
      log.info('[backup] copy saved to the folder', name)
      if (trigger === 'manual')
        this.bus.emit('toast', {
          kind: 'success',
          message: `Копію перевірено й збережено в папку ${basename(dir) || dir}`
        })
    } catch (e) {
      // The local backup was removed meanwhile (a newer one pushed it out): that backup's own job copies the newer.
      if (e instanceof LocalSourceError && e.code === 'ENOENT')
        log.info('[backup] the local backup went away during the folder copy', newest.fileName)
      else if (stillThere()) this.folderFailed(e, dir, trigger)
    } finally {
      // The settings page shows the result (the renderer refetches on this event).
      this.bus.emit('settings:changed', this.config.settings)
    }
  }

  /** Read back from the folder itself: what a cloud client or a flaky disk actually kept. Folder errors propagate. */
  private async copyIsGood(dir: string, name: string, expected: BackupFacts): Promise<boolean> {
    try {
      await verifyBackup(await readFile(join(dir, name)), expected, this.paths.tmpDir)
      return true
    } catch (e) {
      if (e instanceof BackupCheckError) {
        log.warn('[backup] copy check failed', name, e.detail)
        return false
      }
      throw e
    }
  }

  /** Reading Vault's own backup: its errors are not the folder's (an ENOENT here is no «папка недоступна»). */
  private async fromLocal<T>(read: () => Promise<T>): Promise<T> {
    try {
      return await read()
    } catch (e) {
      throw new LocalSourceError(e)
    }
  }

  /** The facts the folder copy must match: kept from the backup just made, or read from the local file. */
  private async factsFor(fileName: string, path: string): Promise<BackupFacts> {
    if (this.factsOf?.fileName === fileName) return this.factsOf.facts
    return readBackupFacts(await readFile(path), this.paths.tmpDir)
  }

  private folderFailed(e: unknown, dir: string, trigger: 'manual' | 'auto'): void {
    const message =
      e instanceof BackupCheckError
        ? 'Копія не пройшла перевірку й видалена, попередні копії не змінено. Подробиці — у журналі.'
        : e instanceof LocalSourceError
          ? 'Не вдалося прочитати бекап на цьому комп’ютері, щоб скопіювати його в папку. Подробиці — у журналі.'
          : folderErrorMessage(e, dir)
    log.warn('[backup] copy to the folder failed', dir, e)
    this.config.updateBackupFolder({ lastError: { at: now(), message: message.slice(0, 1000) } })
    if (trigger === 'auto') {
      const today = dayKey(now())
      if (this.folderFailNotifiedDay === today) return
      this.folderFailNotifiedDay = today
      showNotification({ title: 'Копію бекапу в папку не збережено', body: message })
    }
    const retry = this.config.settings.autoBackup ? ' — Vault спробує ще раз за годину' : ''
    this.bus.emit('toast', {
      kind: 'error',
      message: `Копію в папку не збережено. ${message} Бекап на цьому комп’ютері є${retry}.`
    })
  }
}
