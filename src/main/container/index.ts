/**
 * Composition root: builds every service once and wires them by constructor injection.
 * No module reaches for globals — swapping an implementation means changing only this file.
 */
import { app, session } from 'electron'
import { dirname, join } from 'path'
import { log, logFilePath } from '../core/logger'
import type { Api } from '@shared/api'
import { BackupService } from '../services/backup-service'
import { StorageService } from '../services/storage-service'
import { storageLayout } from '../services/storage-usage'
import { ReminderService } from '../services/reminder-service'
import { bundledExtensionDir, CaptureServer } from '../services/capture-server'
import { ExtensionFolder } from '../services/extension-folder'
import { WindowManager } from '../system/window-manager'
import { TextMenuController } from '../system/text-menu'
import { TrayController } from '../system/tray'
import { timerRoute } from '@shared/domain/time'
import { ShortcutController } from '../system/shortcuts'
import { Updater } from '../system/updater'
import { applyAutostart } from '../system/autostart'
import { SandboxService } from '../system/sandbox-service'
import { SeedService } from '../services/seed-service'
import { mockPng } from '../services/seed'
import { makeBackdate } from '../services/seed/history'
import { PALETTE } from '@shared/colors'
import { MAX } from '@shared/domain/limits'
import type { Profile } from '../core/profile'
import { buildApi } from './build-api'
import { ContainerDomains } from './domains'
import { registerCalendarFeeds } from './register-calendar'
import { createTelegram } from './telegram'
import type { TelegramService } from '../services/telegram'
import { createPhone } from './phone'
import type { PhoneService } from '../services/phone'
import { startIdleWatch } from './idle'
import { createWhatsNew } from './whats-new'
import type { WhatsNewService } from '../services/whats-new'

export class Container extends ContainerDomains {
  /** Built in the constructor: it needs the profile (no copies to an outside folder from the sandbox). */
  readonly backup: BackupService
  readonly storage: StorageService

  readonly textMenu = new TextMenuController()
  readonly windows: WindowManager
  readonly tray: TrayController
  readonly shortcuts: ShortcutController
  readonly updater: Updater
  readonly reminders: ReminderService
  readonly capture: CaptureServer
  readonly extensionFolder: ExtensionFolder
  readonly sandbox: SandboxService
  /** «Telegram»: links and ideas from the phone, polled while Vault runs (init starts it). */
  readonly telegram: TelegramService
  /** «Телефон»: the encrypted copy on the person's Cloudflare Worker, published while Vault runs (init starts it). */
  readonly phone: PhoneService
  /** «Що нового» after an update and the steps it brings (init notices the update). */
  readonly whatsNew: WhatsNewService
  readonly api: Api
  /** «Вас не було N хв»: started by init() (powerMonitor needs app ready); off in automated runs. */
  private stopIdle: () => void = () => undefined
  private disposed = false

  /** `profile`: «Тестовий режим» or the real data; index.ts has already pointed userData at its folder. */
  constructor(
    readonly iconPath: string,
    readonly profile: Profile
  ) {
    super()
    this.backup = new BackupService(this.db, this.paths, this.config, this.search, this.bus, {
      folderCopies: profile.kind === 'main',
      outside: this.outside,
      // No PDF is held open while the files folder is renamed (EPERM on Windows); the restored base may hold
      // PDFs whose text was never read (a copy from before this version).
      fileWork: {
        pause: () => this.fileTextIndexer.pause(),
        resume: () => this.fileTextIndexer.resume()
      },
      afterRestore: () => this.fileTextIndexer.backfill()
    })
    this.storage = new StorageService({
      layout: storageLayout(this.paths, {
        userData: app.getPath('userData'),
        sessionData: app.getPath('sessionData'),
        logsDir: dirname(logFilePath())
      }),
      currentLog: logFilePath,
      installDir: app.isPackaged ? dirname(app.getPath('exe')) : null,
      session: () => session.defaultSession,
      backups: this.backup,
      outside: this.outside
    })
    for (const d of [
      ...this.boards.descriptors,
      this.ideas.descriptor,
      ...this.knowledge.descriptors,
      ...this.media.descriptors,
      ...this.crm.descriptors,
      this.checklists.descriptor,
      this.english.descriptor,
      this.calendar.descriptor,
      ...this.freelance.descriptors,
      ...this.jobs.descriptors,
      this.finance.debts.descriptor,
      this.finance.plans.descriptor,
      this.devProjects.descriptor
    ]) {
      this.registry.register(d)
    }

    this.windows = new WindowManager(
      this.config,
      this.bus,
      iconPath,
      profile.kind,
      this.textMenu,
      this.outside
    )
    this.tray = new TrayController(
      this.windows,
      this.config,
      iconPath,
      (enabled) => this.config.updateSettings({ launchAtLogin: enabled }),
      profile.kind,
      {
        running: () => {
          const run = this.timer.running()
          return run
            ? {
                title: run.title,
                startedAt: run.startedAt,
                route: timerRoute({ type: run.entityType, id: run.entityId })
              }
            : null
        },
        choices: () => ({
          recent: this.timer.recent(3),
          projects: this.crm.recentActiveProjects().map((p) => ({ type: 'project', ...p }))
        }),
        start: (target) => this.timer.start(target),
        stop: () => this.timer.stop(),
        onChange: (cb) => this.timer.onChange(cb)
      }
    )
    this.shortcuts = new ShortcutController(this.config, this.windows)
    this.updater = new Updater(this.bus, this.config, profile.kind)
    this.reminders = new ReminderService(
      this.db,
      this.calendar,
      this.boards,
      (route) => this.windows.showMain(route),
      iconPath,
      this.jobs,
      this.config,
      this.finance
    )
    this.sandbox = new SandboxService({
      profile,
      backup: this.backup,
      scripts: this.scripts,
      updater: this.updater,
      bus: this.bus,
      dispose: () => this.dispose(),
      seed: new SeedService({
        api: () => this.api,
        ledger: this.config,
        bus: this.bus,
        context: {
          palette: PALETTE,
          max: MAX,
          png: mockPng,
          workDir: join(this.paths.dataDir, 'seed-projects'),
          backdate: makeBackdate(this.db)
        },
        muteLinkMeta: () => this.linkMeta.mute()
      })
    })
    // The folder Chrome loads lives in the REAL profile; the test profile only reads it.
    this.extensionFolder = new ExtensionFolder({
      bundledDir: bundledExtensionDir(),
      stableDir: join(profile.mainUserData, 'extension'),
      canWrite: profile.kind === 'main'
    })
    this.telegram = createTelegram(this)
    this.phone = createPhone(this)
    this.whatsNew = createWhatsNew(this)
    this.api = buildApi(this)
    this.capture = new CaptureServer(
      this.config,
      () => this.api,
      this.bus,
      (route) => this.windows.showMain(route),
      iconPath,
      { folder: this.extensionFolder, onExtensionSeen: () => void this.whatsNew.changed() }
    )
    // «Під’єднати до Vault» in the extension: the window comes up with the question; the dialog follows changes.
    this.capture.onPairChange((pending) => {
      if (pending) this.windows.showMain()
      this.bus.emit('capture:pair', pending)
    })
    this.config.onSettingsChange((s) => {
      applyAutostart(s.launchAtLogin, profile.kind)
      this.bus.emit('settings:changed', s)
    })
  }

  /**
   * Before dispose on quit, while the database is open: the Telegram message in hand is finished and unpublished
   * changes go to the phone (at most 3 s each, side by side).
   */
  async settle(): Promise<void> {
    await Promise.all([this.telegram.stop(3000), this.phone.flush(3000)])
  }

  /**
   * Stops everything and closes the database: on quit (will-quit) and before a «Тестовий режим» relaunch,
   * where app.exit() skips will-quit. Idempotent; each step on its own, so one failure (EPERM on
   * config.json) never leaves the database open or stops the relaunch.
   */
  dispose(): void {
    if (this.disposed) return
    this.disposed = true
    const step = (name: string, fn: () => void): void => {
      try {
        fn()
      } catch (e) {
        log.error('[dispose]', name, e)
      }
    }
    step('timer', () => this.stopIdle())
    step('reminders', () => this.reminders.stop())
    step('scripts', () => this.scripts.killAll())
    step('capture', () => this.capture.stop())
    step('telegram', () => void this.telegram.stop())
    step('phone', () => this.phone.stop())
    step('backup', () => this.backup.stop())
    step('updater', () => this.updater.stop())
    step('tray', () => this.tray.destroy())
    step('config', () => this.config.flush())
    step('ai chats', () => this.aiChats.flush())
    step('db', () => this.db.close())
  }

  /** Opens the database (runs pending migrations, a safety copy is made before them). */
  openDb(): void {
    this.db.open()
  }

  /**
   * Housekeeping once the database is open (index.ts calls openDb() first). Each step on its own: a bad
   * record failing one of them every start is logged, and Vault still opens — the data is intact.
   */
  init(): void {
    const housekeep = (name: string, fn: () => void): void => {
      try {
        fn()
      } catch (e) {
        log.error('[startup]', name, e)
      }
    }
    housekeep('search index', () => {
      if (this.search.count() === 0) this.search.rebuild()
      // After an update: accesses joined the text of their client / project (names, hosts — never secrets).
      else if (this.db.migratedOnOpen) {
        this.crm.reindexCredentialOwners()
        // Local projects became registry entities: the ones added before are indexed once.
        this.devProjects.reindex()
      }
    })
    // PDFs attached before this version (or left in the queue by a quit): read in the background.
    housekeep('pdf text', () => {
      if (this.fileTexts.ensureIndex()) log.warn('[file-text] file index was empty: rebuilt')
      this.fileTextIndexer.backfill()
    })
    housekeep('timer', () => {
      this.timer.reconcile()
      this.stopIdle = startIdleWatch(this.timer)
    })
    housekeep('checklist seeds', () => this.checklists.seedIfEmpty(this.config))
    housekeep('freelance seeds', () => this.freelance.seedIfEmpty(this.config))
    housekeep('job seeds', () => this.jobs.seedIfEmpty(this.config))
    housekeep('job tidy', () => this.jobs.tidy())
    housekeep('design file sizes', () => this.media.backfillImageBytes())
    registerCalendarFeeds(this)
    housekeep('telegram', () => void this.telegram.start())
    // Before the phone starts: the update is noticed while the storage still needs it.
    housekeep('whats new', () => this.whatsNew.start())
    housekeep('phone', () => this.phone.start())
    housekeep('trash purge', () => this.trash.purgeExpired())
    housekeep('stale drafts', () => this.trash.purgeStaleDrafts())
    // A newer bundled extension goes to the folder Chrome loads (async; logs and never throws).
    void this.extensionFolder.sync()
    setInterval(() => housekeep('trash purge', () => this.trash.purgeExpired()), 6 * 3600_000)
    // Bookmarks still without an icon: a few per start, once the window is up (not the test profile: its data sets
    // are never read from the network).
    if (this.profile.kind !== 'sandbox')
      setTimeout(() => housekeep('site icons', () => this.linkMeta.backfillIcons()), 30_000)
  }
}
