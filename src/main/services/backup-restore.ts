import { app, BrowserWindow, dialog } from 'electron'
import { existsSync, mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'fs'
import { dirname, isAbsolute, join, relative, resolve } from 'path'
import Database from 'better-sqlite3'
import { log } from '../core/logger'
import type { Unzipped } from 'fflate'
import { unzipAsync } from '../core/zip'
import { retryBusy, UserError } from '../core/util'
import { MANIFEST, removeDatabaseFiles, removeSidecars } from './backup-verify'
import { BACKUP_EXT } from './backup-folder'
import { BackupRotation } from './backup-rotation'
import { encryptedSamples, hasUnreadableSecrets } from './backup-secrets'
import { LOG_HINT, compareVersions, restoreFailMessage, type Manifest } from './backup-shared'

/** Restoring from a copy, with a safety copy first. */
export abstract class BackupRestore extends BackupRotation {
  async restore(path?: string): Promise<boolean> {
    if (this.restoring) throw new UserError('Відновлення вже виконується')
    this.restoring = true
    try {
      return await this.restoreFrom(path)
    } finally {
      this.restoring = false
    }
  }

  private async restoreFrom(path?: string): Promise<boolean> {
    let file = path
    if (!file) {
      const res = await dialog.showOpenDialog(this.parent(), {
        title: 'Відновити з бекапу',
        defaultPath: this.paths.backupsDir,
        properties: ['openFile'],
        filters: [{ name: 'Vault backup', extensions: [BACKUP_EXT, 'zip'] }]
      })
      if (res.canceled || !res.filePaths[0]) return false
      file = res.filePaths[0]
    }
    const confirm = await dialog.showMessageBox(this.parent(), {
      type: 'warning',
      buttons: ['Відновити', 'Скасувати'],
      defaultId: 1,
      cancelId: 1,
      title: 'Відновлення',
      message: 'Поточні дані буде замінено даними з бекапу.',
      detail: 'Перед цим автоматично збережеться бекап поточного стану.'
    })
    if (confirm.response !== 0) return false

    let archive: Unzipped
    let manifest: Manifest
    try {
      archive = await unzipAsync(readFileSync(file))
      const manifestRaw = archive[MANIFEST]
      if (!manifestRaw || !archive['vault.db'])
        throw new Error('no manifest or vault.db in the archive')
      manifest = JSON.parse(new TextDecoder().decode(manifestRaw)) as Manifest
    } catch (e) {
      log.warn('[backup] unreadable backup', file, e)
      throw new UserError('Файл пошкоджений або це не бекап Vault')
    }
    if (manifest.format !== 'vault-backup') throw new UserError('Невідомий формат бекапу')
    // A backup from a newer Vault may carry migrations this version doesn't know.
    if (manifest.appVersion && compareVersions(manifest.appVersion, app.getVersion()) > 0)
      throw new UserError(
        `Бекап зроблено новішою версією Vault (${manifest.appVersion}). Спершу оновіть застосунок.`
      )

    // Check the database inside the archive before touching current data.
    const stamp = Date.now()
    const candidate = join(this.paths.tmpDir, `restore-${stamp}.db`)
    mkdirSync(this.paths.tmpDir, { recursive: true })
    writeFileSync(candidate, archive['vault.db'])
    let foreignSecrets = false
    let probe: Database.Database | null = null
    try {
      probe = new Database(candidate, { readonly: true, fileMustExist: true })
      const ok = probe.pragma('quick_check', { simple: true })
      if (ok === 'ok' && this.opts.secrets)
        foreignSecrets = hasUnreadableSecrets(encryptedSamples(probe), this.opts.secrets)
      probe.close()
      probe = null
      removeSidecars(candidate)
      if (ok !== 'ok') throw new Error(String(ok))
    } catch (e) {
      // An open handle would keep the file locked on Windows: the user would see EPERM instead of the reason.
      probe?.close()
      removeDatabaseFiles(candidate)
      log.warn('[backup] the database in the backup failed the check', file, e)
      throw new UserError('База в бекапі пошкоджена — відновити з нього не вийде')
    }

    // Archive entries are untrusted: only plain relative paths that stay inside files/ (zip-slip incl. «..\»).
    const files: [string, Uint8Array][] = []
    for (const [name, bytes] of Object.entries(archive)) {
      if (!name.startsWith('files/') || name.endsWith('/')) continue
      const parts = name.slice('files/'.length).split(/[\\/]/)
      if (parts.some((p) => p === '' || p === '.' || p === '..' || p.includes(':'))) {
        log.warn(`[backup] skipped unsafe entry: ${name}`)
        continue
      }
      const abs = resolve(this.paths.filesDir, ...parts)
      const back = relative(this.paths.filesDir, abs)
      if (!back || back.startsWith('..') || isAbsolute(back)) {
        log.warn(`[backup] skipped entry outside files: ${name}`)
        continue
      }
      files.push([abs, bytes])
    }

    try {
      await this.create({ saveAs: false, label: 'pre-restore' })
    } catch (e) {
      rmSync(candidate, { force: true })
      throw e
    }

    // Swap with rollback: if anything fails, the current DB and files come back exactly as they were.
    // The flags record what has actually moved: a rename that failed (EBUSY from an antivirus) left the
    // live database or folder in place, and the rollback must not delete it.
    const { dbFile, filesDir } = this.paths
    const oldDb = join(this.paths.tmpDir, `db-before-restore-${stamp}.db`)
    const oldFiles = join(this.paths.tmpDir, `files-before-restore-${stamp}`)
    const hadFiles = existsSync(filesDir)
    let movedDb = false
    let placedDb = false
    let movedFiles = false
    let createdFiles = false
    await this.opts.fileWork?.pause()
    this.ctx.close()
    try {
      for (const suffix of ['-wal', '-shm']) rmSync(dbFile + suffix, { force: true })
      if (existsSync(dbFile)) {
        renameSync(dbFile, oldDb)
        movedDb = true
      }
      renameSync(candidate, dbFile)
      placedDb = true
      if (hadFiles) {
        renameSync(filesDir, oldFiles)
        movedFiles = true
      }
      mkdirSync(filesDir, { recursive: true })
      createdFiles = true
      for (const [abs, bytes] of files) {
        mkdirSync(dirname(abs), { recursive: true })
        writeFileSync(abs, bytes)
      }
      this.ctx.open() // runs migrations on the restored DB
    } catch (e) {
      log.error('[backup] restore failed, rolling back', e)
      rmSync(candidate, { force: true })
      try {
        this.ctx.close()
      } catch {
        /* not open */
      }
      // vault.db never disappears: the old file is renamed over the restored one (rename replaces on Windows).
      // What can't be put back stays where it is and the user is told where.
      const kept: string[] = []
      try {
        // WAL of the restored database must not be replayed onto the old one.
        for (const suffix of ['-wal', '-shm']) rmSync(dbFile + suffix, { force: true })
        if (movedDb) retryBusy(() => renameSync(oldDb, dbFile))
        else if (placedDb) rmSync(dbFile, { force: true })
      } catch (re) {
        log.error('[backup] could not put the current database back', oldDb, re)
        kept.push(`базу — у ${oldDb}`)
      }
      try {
        if (movedFiles || (createdFiles && !hadFiles))
          rmSync(filesDir, { recursive: true, force: true })
        if (movedFiles) retryBusy(() => renameSync(oldFiles, filesDir))
      } catch (re) {
        log.error('[backup] could not put the current files back', oldFiles, re)
        kept.push(`папку з файлами — у ${oldFiles}`)
      }
      try {
        this.ctx.open()
      } catch (oe) {
        log.error('[backup] could not reopen the database after the rollback', oe)
      }
      this.opts.fileWork?.resume()
      if (kept.length) {
        throw new UserError(
          `Не вдалося повернути поточні дані: ${kept.join('; ')}. Перезапустіть Vault, подробиці — у журналі: ${LOG_HINT}.`
        )
      }
      throw new UserError(restoreFailMessage(e))
    }
    this.opts.fileWork?.resume()
    if (foreignSecrets) this.config.restoreSecretsNotice = true
    this.search.rebuild()
    try {
      this.opts.afterRestore?.()
    } catch (e) {
      log.error('[backup] after restore', e)
    }
    this.bus.dataChanged('all')
    for (const w of BrowserWindow.getAllWindows()) w.webContents.reload()
    // The old data goes only once the restored one is in use.
    rmSync(oldDb, { force: true })
    rmSync(oldFiles, { recursive: true, force: true })
    return true
  }
}
