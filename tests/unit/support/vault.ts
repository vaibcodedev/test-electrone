/**
 * A real Vault backend for unit tests: DbContext on a fresh database in a temp folder, the cross-cutting
 * services and the modules that need each other (boards, crm, calendar, jobs) — wired like container.ts.
 * Electron is not available under plain Node: test files mock 'electron' and the logger before importing this.
 */
import { mkdtempSync, readFileSync, rmSync } from 'fs'
import { tmpdir } from 'os'
import { join, resolve } from 'path'
import { DbContext } from '@main/db/client'
import { EntityRegistry } from '@main/core/registry'
import { EventBus } from '@main/core/event-bus'
import { SearchIndex } from '@main/services/search-index'
import { TagService } from '@main/services/tag-service'
import { LinkService } from '@main/services/link-service'
import { PinService } from '@main/services/pin-service'
import { FileStorage } from '@main/services/file-storage'
import { AttachmentService } from '@main/services/attachment-service'
import {
  AttachmentTextIndexer,
  AttachmentTextStore,
  type ExtractFile
} from '@main/services/attachment-text'
import { extractPdfText, PDF_LIMITS } from '@main/services/pdf-text/extract'
import { SecretBox } from '@main/services/secret-box'
import { TrashService } from '@main/services/trash-service'
import { RevisionService } from '@main/services/revision-service'
import { TimerService } from '@main/services/timer/timer-service'
import { timerApi } from '@main/services/timer/timer-api'
import { ImportService } from '@main/services/import-service'
import { CalendarExportService } from '@main/services/calendar-export'
import { BoardsModule } from '@main/domains/boards'
import { CrmModule } from '@main/domains/crm'
import { CalendarModule } from '@main/domains/calendar'
import { JobsModule } from '@main/domains/jobs'
import { MediaModule } from '@main/domains/media'
import { EnglishModule } from '@main/domains/english'
import { FreelanceModule } from '@main/domains/freelance'
import { ChecklistsModule } from '@main/domains/checklists'
import { DevProjectsModule } from '@main/domains/dev-projects'
import { GitClient } from '@main/services/git-client'
import { ScriptRunner } from '@main/system/script-runner'
import { noOutside } from './outside'
import type { NpmCommand, NpmRun } from '@main/core/npm-probe'
import { idleThresholdMs } from '@shared/domain/time'
import type { ModuleContext } from '@main/domains/context'
import type { Api as ApiContract } from '@shared/api'

type Api = Pick<
  ApiContract,
  | 'boards'
  | 'cards'
  | 'projects'
  | 'time'
  | 'timer'
  | 'events'
  | 'jobs'
  | 'components'
  | 'moodboards'
  | 'english'
  | 'platforms'
  | 'proposals'
  | 'credits'
  | 'clients'
  | 'templates'
  | 'checklists'
  | 'devProjects'
>

export class Vault {
  readonly dir = mkdtempSync(join(tmpdir(), 'vault-unit-'))
  readonly db = new DbContext(join(this.dir, 'vault.db'), resolve('src/main/db/migrations'))
  readonly registry = new EntityRegistry(this.db)
  readonly fileTexts = new AttachmentTextStore(this.db)
  readonly search = new SearchIndex(this.db, this.registry, this.fileTexts)
  /** How a PDF is read: in-process here (the app uses a worker thread); a test can swap it. */
  extractPdf: ExtractFile = async (abs) => extractPdfText(readFileSync(abs))
  readonly fileTextIndexer: AttachmentTextIndexer
  readonly tags = new TagService(this.db, this.registry)
  readonly links = new LinkService(this.db, this.registry)
  readonly files = new FileStorage(join(this.dir, 'files'))
  readonly trash: TrashService
  readonly timer: TimerService
  /** What the timer's heartbeat wrote (config.json in the app). */
  aliveAt: number | null = null
  /** «Налаштування → Таймер»: minutes away before the question, 0 — off. */
  idleMinutes = 10
  readonly revisions: RevisionService
  readonly importer = new ImportService(this.db, this.tags)
  readonly boards: BoardsModule
  readonly crm: CrmModule
  readonly calendar: CalendarModule
  /** «Експорт .ics»; the save dialog answers `savePath` (null — cancelled). */
  readonly calendarExport: CalendarExportService
  savePath: string | null = null
  readonly jobs: JobsModule
  readonly media: MediaModule
  readonly checklists: ChecklistsModule
  readonly devProjects: DevProjectsModule
  /** What «Перевірити залежності» gets from npm (the app runs the real one); a test sets it. */
  npmRuns: Record<NpmCommand, NpmRun> = {
    outdated: { stdout: '{}', code: 0, failure: null },
    audit: { stdout: '{"metadata":{"vulnerabilities":{}}}', code: 0, failure: null }
  }
  readonly api: Api
  /** What modules get from container.ts: a test can build one more module on the same database. */
  readonly m: ModuleContext

  constructor() {
    this.db.open()
    const pins = new PinService(this.db, this.registry)
    this.fileTextIndexer = new AttachmentTextIndexer({
      ctx: this.db,
      store: this.fileTexts,
      resolve: (rel) => this.files.resolve(rel),
      extract: (abs, signal) => this.extractPdf(abs, signal),
      maxBytes: PDF_LIMITS.maxBytes
    })
    const attachments = new AttachmentService(
      this.db,
      this.files,
      this.registry,
      this.fileTextIndexer,
      noOutside
    )
    const bus = new EventBus()
    this.timer = new TimerService({
      ctx: this.db,
      registry: this.registry,
      bus,
      alive: { get: () => this.aliveAt, set: (ts) => (this.aliveAt = ts) },
      owners: {
        checklist: () => ({ refuse: (id) => this.checklists.timerRefusal(id) }),
        devProject: () => this.devProjects.timerOwner()
      },
      idleMs: () => idleThresholdMs(this.idleMinutes)
    })
    const m: ModuleContext = (this.m = {
      db: this.db,
      registry: this.registry,
      repo: { ctx: this.db, tags: this.tags, search: this.search },
      links: this.links,
      files: this.files,
      attachments,
      bus,
      secrets: new SecretBox()
    })
    this.boards = new BoardsModule(m)
    this.crm = new CrmModule(m, this.timer)
    this.calendar = new CalendarModule(m)
    this.calendarExport = new CalendarExportService(this.calendar, async () => this.savePath)
    this.jobs = new JobsModule(m, this.calendar)
    this.media = new MediaModule(m)
    const english = new EnglishModule(m)
    const freelance = new FreelanceModule(m, this.crm)
    const checklists = (this.checklists = new ChecklistsModule(m))
    this.devProjects = new DevProjectsModule(
      m,
      new GitClient(),
      new ScriptRunner(bus),
      { purge: (ref) => this.trash.purge(ref) },
      noOutside,
      { run: async (_cwd, command) => this.npmRuns[command] }
    )
    for (const d of [
      ...this.boards.descriptors,
      ...this.crm.descriptors,
      this.calendar.descriptor,
      ...this.jobs.descriptors,
      ...this.media.descriptors,
      english.descriptor,
      ...freelance.descriptors,
      checklists.descriptor,
      this.devProjects.descriptor
    ]) {
      this.registry.register(d)
    }
    const { tags, links, search, files } = this
    this.trash = new TrashService(this.db, this.registry, {
      time: this.timer,
      tags,
      links,
      pins,
      attachments,
      search,
      files
    })
    this.revisions = new RevisionService(this.db, this.registry, tags, search, files)
    this.api = {
      boards: this.boards.boardsApi(),
      cards: this.boards.cardsApi(),
      projects: this.crm.projectsApi(),
      time: this.crm.timeApi(),
      timer: timerApi(this.timer),
      events: { ...this.calendar.api(), ...this.calendarExport.api() },
      jobs: this.jobs.api(),
      components: this.media.componentsApi(),
      moodboards: this.media.moodboardsApi(),
      english: english.api(),
      platforms: freelance.platformsApi(),
      proposals: freelance.proposalsApi(),
      credits: freelance.creditsApi(),
      clients: this.crm.clientsApi(),
      templates: freelance.templatesApi(),
      checklists: checklists.api(),
      devProjects: this.devProjects.api()
    }
  }

  close(): void {
    this.db.close()
    rmSync(this.dir, { recursive: true, force: true })
  }
}

export function openVault(): Vault {
  return new Vault()
}
