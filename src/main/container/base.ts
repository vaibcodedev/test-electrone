import { app } from 'electron'
import { AppPaths } from '../core/paths'
import { ConfigStore } from '../core/config-store'
import { EventBus } from '../core/event-bus'
import { EntityRegistry } from '../core/registry'
import { DbContext } from '../db/client'
import { SearchIndex } from '../services/search-index'
import { TagService } from '../services/tag-service'
import { LinkService } from '../services/link-service'
import { MentionService } from '../services/mention-service'
import { PinService } from '../services/pin-service'
import { FileStorage } from '../services/file-storage'
import { AttachmentService } from '../services/attachment-service'
import { AttachmentTextIndexer, AttachmentTextStore } from '../services/attachment-text'
import { PDF_LIMITS } from '../services/pdf-text/extract'
import { extractPdfInWorker } from '../services/pdf-text/run-worker'
import { RevisionService } from '../services/revision-service'
import { TrashService } from '../services/trash-service'
import { OldDraftSweep } from '../services/old-draft-sweep'
import { SecretBox } from '../services/secret-box'
import { TimerService } from '../services/timer/timer-service'
import type { ModuleContext } from '../domains/context'
import type { ChecklistsModule } from '../domains/checklists'
import type { DevProjectsModule } from '../domains/dev-projects'
import { idleThresholdMs } from '@shared/domain/time'
import { createOutside } from '../system/outside'

/** The base of the composition root: paths, config, the database and the cross-cutting services. */
export abstract class ContainerBase {
  readonly paths = new AppPaths()
  readonly config = new ConfigStore(this.paths.configFile)
  readonly bus = new EventBus()
  /** The browser, Explorer, editors: silent in automated runs. */
  readonly outside = createOutside()
  readonly db = new DbContext(
    this.paths.dbFile,
    this.paths.migrationsDir,
    this.paths.backupsDir,
    app.getVersion()
  )
  readonly registry = new EntityRegistry(this.db)
  /** Text of attached PDFs: an index of its own, searched by Ctrl+K only (never the chat ШІ, export or the log). */
  readonly fileTexts = new AttachmentTextStore(this.db)
  readonly search = new SearchIndex(this.db, this.registry, this.fileTexts)
  readonly tags = new TagService(this.db, this.registry)
  readonly links = new LinkService(this.db, this.registry)
  readonly mentions = new MentionService(this.db, this.registry)
  readonly pins = new PinService(this.db, this.registry)
  readonly files = new FileStorage(this.paths.filesDir)
  readonly fileTextIndexer = new AttachmentTextIndexer({
    ctx: this.db,
    store: this.fileTexts,
    resolve: (rel) => this.files.resolve(rel),
    extract: (abs, signal) => extractPdfInWorker(abs, signal),
    maxBytes: PDF_LIMITS.maxBytes
  })
  readonly attachments = new AttachmentService(
    this.db,
    this.files,
    this.registry,
    this.fileTextIndexer,
    this.outside
  )
  readonly secrets = new SecretBox()
  readonly revisions = new RevisionService(
    this.db,
    this.registry,
    this.tags,
    this.search,
    this.files
  )
  /** Built later (ContainerDomains): the timer asks them about their records only once the app runs. */
  abstract readonly checklists: ChecklistsModule
  abstract readonly devProjects: DevProjectsModule

  /** The app-wide timer: CRM, cards and the title bar share one running record; the trash clears its records. */
  readonly timer = new TimerService({
    ctx: this.db,
    registry: this.registry,
    bus: this.bus,
    alive: {
      get: () => this.config.timerAliveAt,
      set: (ts) => (this.config.timerAliveAt = ts)
    },
    owners: {
      checklist: () => ({ refuse: (id) => this.checklists.timerRefusal(id) }),
      devProject: () => this.devProjects.timerOwner()
    },
    idleMs: () => idleThresholdMs(this.config.settings.timerIdleMinutes)
  })
  readonly trash = new TrashService(this.db, this.registry, {
    time: this.timer,
    tags: this.tags,
    links: this.links,
    pins: this.pins,
    attachments: this.attachments,
    search: this.search,
    files: this.files
  })

  /** Once after the update: empty «Нова …» of older versions to the trash (init runs it). */
  readonly oldDrafts = new OldDraftSweep({
    repo: { ctx: this.db, tags: this.tags, search: this.search },
    registry: this.registry,
    mentions: this.mentions,
    ledger: this.config
  })

  protected readonly moduleCtx: ModuleContext = {
    db: this.db,
    registry: this.registry,
    repo: { ctx: this.db, tags: this.tags, search: this.search },
    links: this.links,
    files: this.files,
    attachments: this.attachments,
    bus: this.bus,
    secrets: this.secrets
  }
}
