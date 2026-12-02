import { existsSync, readdirSync, rmSync, statSync } from 'fs'
import { join } from 'path'
import { log } from '../core/logger'
import { type BackupEntry, type StorageFreed } from '@shared/domain/system'
import { showNotification } from '../core/notify'
import { removeFiles } from '../core/remove-files'
import { DAY_MS, dayKey, now, UserError } from '../core/util'
import { BACKUP_EXT } from './backup-folder'
import { BackupArchives } from './backup-archives'
import {
  LOG_HINT,
  MANUAL_PRE_RESTORE_KEEP,
  PRE_RESTORE_KEEP,
  STALE_PART_MS,
  UNCHECKED
} from './backup-shared'

/** Which copies stay: rotation, pruning, the automatic schedule. */
export abstract class BackupRotation extends BackupArchives {
  /**
   * Backups in rotation groups: regular / safety copies before a restore, each checked / unchecked. An unchecked
   * backup only ever pushes out an older unchecked one of its kind, never a checked one.
   */
  private rotationGroups(): { regular: BackupEntry[]; pre: BackupEntry[] }[] {
    const all = this.list().filter((b) => b.fileName.startsWith('vault-'))
    const unchecked = (b: BackupEntry): boolean => b.fileName.includes(`-${UNCHECKED}`)
    const pre = (b: BackupEntry): boolean => b.fileName.startsWith('vault-pre-restore-')
    return [false, true].map((u) => ({
      regular: all.filter((b) => !pre(b) && unchecked(b) === u),
      pre: all.filter((b) => pre(b) && unchecked(b) === u)
    }))
  }

  /**
   * Keeps the newest `backupKeep` regular backups and the 3 newest safety copies made before a restore (in each
   * group, see rotationGroups). Also removes «.part» files a quit mid-write left behind (backups folder only, never a
   * «Зберегти як…» folder).
   */
  protected prune(): void {
    for (const g of this.rotationGroups())
      for (const b of [
        ...g.regular.slice(this.config.settings.backupKeep),
        ...g.pre.slice(PRE_RESTORE_KEEP)
      ])
        rmSync(b.path, { force: true })
    for (const f of readdirSync(this.paths.backupsDir)) {
      if (!f.endsWith(`.${BACKUP_EXT}.part`)) continue
      const part = join(this.paths.backupsDir, f)
      if (now() - statSync(part).mtimeMs > STALE_PART_MS) rmSync(part, { force: true })
    }
  }

  /** A backup or a restore is running: files in the backups folder must not be removed meanwhile. */
  isBusy(): boolean {
    return this.running || this.restoring
  }

  /**
   * What «Видалити старі» (Налаштування → Сховище) removes: regular backups beyond `backupKeep`, safety
   * copies before a restore beyond the newest one, and stale «.part» files. Never the pre-update copies of
   * the database (insurance before migrations) and never files Vault did not write.
   */
  prunePlan(): { path: string; size: number }[] {
    const plan = this.rotationGroups()
      .flatMap((g) => [
        ...g.regular.slice(this.config.settings.backupKeep),
        ...g.pre.slice(MANUAL_PRE_RESTORE_KEEP)
      ])
      .map((b) => ({ path: b.path, size: b.size }))
    if (!existsSync(this.paths.backupsDir)) return plan
    for (const f of readdirSync(this.paths.backupsDir)) {
      if (!f.endsWith(`.${BACKUP_EXT}.part`)) continue
      const part = join(this.paths.backupsDir, f)
      const st = statSync(part, { throwIfNoEntry: false })
      if (st && now() - st.mtimeMs > STALE_PART_MS) plan.push({ path: part, size: st.size })
    }
    return plan
  }

  /** Removes `prunePlan()`; no backup or restore can start meanwhile (they share the `running` flag). */
  async pruneOld(): Promise<StorageFreed> {
    if (this.isBusy()) throw new UserError('Зачекайте, поки завершиться бекап, і спробуйте ще раз')
    this.running = true
    try {
      const freed = await removeFiles(this.prunePlan(), 'backup')
      log.info('[backup] removed old backups', freed)
      return freed
    } finally {
      this.running = false
    }
  }

  /** Daily automatic backup; checks hourly so a sleeping laptop still gets one. */
  startAuto(): void {
    const check = (): void => {
      const s = this.config.settings
      if (!s.autoBackup) return
      const last = this.config.lastBackupAt ?? 0
      // The day's backup is made: a copy the folder missed (disk unplugged, cloud not running) is retried hourly.
      if (now() - last < DAY_MS) return void this.syncFolder('auto')
      // A manual backup or a restore is running: not a failure, the next hourly check tries again.
      if (this.running || this.restoring) return
      this.create({ saveAs: false }, 'auto')
        .then(() => {
          this.failNotifiedDay = null
        })
        .catch((e) => this.autoFailed(e))
    }
    setTimeout(check, 20_000)
    this.timer = setInterval(check, 60 * 60_000)
  }

  /** Without a word the user finds out only when they need a backup that was never made. */
  private autoFailed(e: unknown): void {
    log.error('[backup] auto backup failed', e)
    const today = dayKey(now())
    if (this.failNotifiedDay === today) return
    this.failNotifiedDay = today
    showNotification({ title: 'Автобекап не вдався', body: `Подробиці — у журналі: ${LOG_HINT}` })
    this.bus.emit('toast', {
      kind: 'error',
      message: `Автобекап не вдався — подробиці в журналі: ${LOG_HINT}`
    })
  }
}
