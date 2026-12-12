import { app, BrowserWindow, dialog } from 'electron'
import {
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  renameSync,
  rmSync,
  statSync,
  writeFileSync
} from 'fs'
import { dirname, join } from 'path'
import { log } from '../core/logger'
import type { Outside } from '../core/outside'
import type { AsyncZippable } from 'fflate'
import { zipAsync } from '../core/zip'
import type { BackupEntry } from '@shared/domain/system'
import type { DbContext } from '../db/client'
import type { AppPaths } from '../core/paths'
import type { ConfigStore } from '../core/config-store'
import type { EventBus } from '../core/event-bus'
import type { SearchIndex } from './search-index'
import type { SecretOpener } from './backup-secrets'
import { now, UserError } from '../core/util'
import {
  BackupCheckError,
  databaseRows,
  DB_ENTRY,
  filesFacts,
  MANIFEST,
  removeDatabaseFiles,
  verifyBackup,
  type BackupFacts
} from './backup-verify'
import { BACKUP_EXT } from './backup-folder'
import { LOG_HINT, UNCHECKED, collectFiles, type Manifest } from './backup-shared'

/** Making a backup: the archive, its manifest and the check of what was written. */
export abstract class BackupArchives {
  protected timer: NodeJS.Timeout | null = null
  protected running = false
  /** A restore is swapping the database: no second restore, no auto-backup meanwhile. */
  protected restoring = false
  /** Day a failed auto-backup was last reported: once a day is enough, the hourly retry stays silent. */
  protected failNotifiedDay: string | null = null
  /** The same for «Папка для копій»: an unplugged disk is retried every hour, reported once a day. */
  protected folderFailNotifiedDay: string | null = null
  /** The copy to the folder in progress: one at a time, a second call waits for it. */
  protected folderJob: Promise<void> | null = null
  /** Asked for while a job ran: one more run after it (the strongest trigger wins). */
  protected folderRerun: 'manual' | 'auto' | null = null
  /** Facts of the newest regular backup, so its folder copy is checked against the snapshot it came from. */
  protected factsOf: { fileName: string; facts: BackupFacts } | null = null

  constructor(
    protected readonly ctx: DbContext,
    protected readonly paths: AppPaths,
    protected readonly config: ConfigStore,
    protected readonly search: SearchIndex,
    protected readonly bus: EventBus,
    /** `folderCopies: false` — «Тестовий режим»: test data never goes to an outside folder. */
    protected readonly opts: {
      folderCopies: boolean
      /** «Відкрити папку» of the copies folder. */
      outside: Pick<Outside, 'openPath'>
      hostname?: string
      /**
       * Background reading of attached files (PDF text): paused for the swap — a file held open by it makes the
       * rename of the files folder fail on Windows — and resumed after it, restored or rolled back.
       */
      fileWork?: { pause(): Promise<void>; resume(): void }
      /** After a successful restore, once the index is rebuilt (the PDF text backfill). */
      afterRestore?: () => void
      /** Opens the secrets of the restored base: those it can't open came from another computer. */
      secrets?: SecretOpener
    }
  ) {}

  list(): BackupEntry[] {
    if (!existsSync(this.paths.backupsDir)) return []
    return readdirSync(this.paths.backupsDir)
      .filter((f) => f.endsWith(`.${BACKUP_EXT}`))
      .map((fileName) => {
        const path = join(this.paths.backupsDir, fileName)
        const st = statSync(path)
        return { fileName, path, size: st.size, createdAt: st.mtimeMs }
      })
      .sort((a, b) => b.createdAt - a.createdAt)
  }

  private stamp(): string {
    const d = new Date()
    const p = (n: number): string => String(n).padStart(2, '0')
    return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}_${p(d.getHours())}-${p(d.getMinutes())}-${p(d.getSeconds())}`
  }

  /**
   * Builds the backup archive bytes and the facts its copies are checked against (rows per table, files).
   * `strict: false` (the safety copy before a restore): a snapshot that fails the check is still archived, with
   * `facts: null` — a restore must never be blocked, least of all when the live database is the broken one.
   */
  async build(strict = true): Promise<{ bytes: Uint8Array; facts: BackupFacts | null }> {
    const tmpDb = join(this.paths.tmpDir, `backup-${Date.now()}.db`)
    try {
      await this.ctx.backupTo(tmpDb)
      const manifest: Manifest = {
        format: 'vault-backup',
        version: 1,
        appVersion: app.getVersion(),
        createdAt: now()
      }
      const entries: AsyncZippable = {
        [MANIFEST]: new TextEncoder().encode(JSON.stringify(manifest, null, 2)),
        [DB_ENTRY]: readFileSync(tmpDb)
      }
      collectFiles(this.paths.filesDir, 'files', entries)
      const files: Record<string, Uint8Array> = {}
      for (const [name, value] of Object.entries(entries))
        files[name] = Array.isArray(value) ? (value[0] as Uint8Array) : (value as Uint8Array)
      // Counted on the snapshot itself: a broken live database fails here, before any old copy is rotated out.
      let facts: BackupFacts | null = null
      try {
        facts = { rows: databaseRows(tmpDb), files: filesFacts(files) }
      } catch (e) {
        log.error('[backup] the database snapshot failed the check', e)
        if (strict)
          throw new UserError(
            `База даних не пройшла перевірку — бекап не зроблено, попередні копії не змінено. Подробиці — у журналі: ${LOG_HINT}.`
          )
      }
      return { bytes: await zipAsync(entries, { level: 6 }), facts }
    } finally {
      removeDatabaseFiles(tmpDb)
    }
  }

  /**
   * `trigger` — who asked: «Зробити бекап зараз» (manual: the folder copy reports its result) or the daily check.
   * A regular backup (not «Зберегти у файл», not the copy before a restore) then goes to «Папка для копій» too.
   */
  async create(
    opts: { saveAs: boolean; label?: string },
    trigger: 'manual' | 'auto' = 'manual'
  ): Promise<BackupEntry | null> {
    if (this.running) throw new UserError('Бекап уже виконується')
    this.running = true
    let entry: BackupEntry
    let verified: boolean
    try {
      const stamp = this.stamp()
      const label = opts.label ? `${opts.label}-` : ''
      const fileName = `vault-${label}${stamp}.${BACKUP_EXT}`
      let target = join(this.paths.backupsDir, fileName)
      if (opts.saveAs) {
        const res = await dialog.showSaveDialog(this.parent(), {
          title: 'Зберегти бекап',
          defaultPath: join(app.getPath('documents'), fileName),
          filters: [{ name: 'Vault backup', extensions: [BACKUP_EXT] }]
        })
        if (res.canceled || !res.filePath) return null
        target = res.filePath
      }
      // The safety copy before a restore is kept whatever its check says: it must not stop the restore.
      const safety = opts.label === 'pre-restore'
      const facts = await this.writeArchive(target, !safety)
      // Read back from disk and checked before it may push an older copy out of the rotation.
      verified = !!facts && (await this.checkWritten(target, facts, safety))
      if (!verified && !opts.saveAs) {
        // Kept under its own name: an unchecked backup has its own rotation and never pushes a checked one out.
        const unchecked = join(
          this.paths.backupsDir,
          `vault-${label}${UNCHECKED}${stamp}.${BACKUP_EXT}`
        )
        renameSync(target, unchecked)
        target = unchecked
      }
      this.config.lastBackupAt = now()
      if (!opts.saveAs) this.prune()
      if (verified && !opts.saveAs && !opts.label) this.factsOf = { fileName, facts: facts! }
      const st = statSync(target)
      entry = {
        fileName: target.split(/[\\/]/).pop()!,
        path: target,
        size: st.size,
        createdAt: st.mtimeMs
      }
    } finally {
      this.running = false
    }
    if (!verified && opts.label !== 'pre-restore')
      this.bus.emit('toast', {
        kind: 'error',
        message: `Бекап збережено без перевірки: Vault не зміг прочитати його назад (найчастіше — файл більший за 2 ГБ; відновити з такого ця версія не зможе). Перевірені бекапи не видаляються. Подробиці — у журналі: ${LOG_HINT}.`
      })
    // Not awaited: a slow cloud folder or an unplugged disk never holds the backup itself.
    if (!opts.saveAs && !opts.label) void this.syncFolder(trigger)
    return entry
  }

  /** Builds and writes the archive (aside, then renamed); the bytes go out of scope before the read-back. */
  private async writeArchive(target: string, strict: boolean): Promise<BackupFacts | null> {
    const { bytes, facts } = await this.build(strict)
    mkdirSync(dirname(target), { recursive: true })
    // Written aside and renamed: a full disk or a quit mid-write leaves a «.part» (list() skips it),
    // not a truncated backup that looks fine and takes a rotation slot.
    const part = `${target}.part`
    try {
      writeFileSync(part, bytes)
      renameSync(part, target)
    } catch (e) {
      rmSync(part, { force: true })
      throw e
    }
    return facts
  }

  /**
   * true — read back from disk and equal to its snapshot. A backup that reads back wrong is removed (a bad copy is
   * worse than none) and refused; the safety copy before a restore is kept instead. A check that cannot run (a
   * file over 2 GiB, no memory, the file held by another program) is not a failed check: false, the file stays.
   */
  private async checkWritten(
    target: string,
    facts: BackupFacts,
    keepIfBad: boolean
  ): Promise<boolean> {
    try {
      await verifyBackup(readFileSync(target), facts, this.paths.tmpDir)
      return true
    } catch (e) {
      if (!(e instanceof BackupCheckError)) {
        log.warn('[backup] the new backup could not be checked, kept unchecked', target, e)
        return false
      }
      if (keepIfBad) {
        log.error('[backup] the safety copy failed the check, kept unchecked', target, e)
        return false
      }
      rmSync(target, { force: true })
      log.error('[backup] the new backup failed the check and was removed', target, e)
      throw new UserError(
        `Бекап не пройшов перевірку й не збережений — попередні копії не змінено. Подробиці — у журналі: ${LOG_HINT}.`
      )
    }
  }

  // Implemented by a later part of the class.
  protected abstract prune(): void
  abstract syncFolder(trigger: 'manual' | 'auto'): Promise<void>
  protected abstract parent(): BrowserWindow
}
