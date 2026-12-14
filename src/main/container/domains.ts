import { app, BrowserWindow, clipboard, dialog, net } from 'electron'
import { join } from 'path'
import { SecretClipboard } from '../services/secret-clipboard'
import { SshTerminal } from '../system/ssh-terminal'
import { ExportService } from '../services/export-service'
import { CalendarExportService } from '../services/calendar-export'
import { DashboardService } from '../services/dashboard-service'
import { BoardsModule } from '../domains/boards'
import { IdeasModule } from '../domains/ideas'
import { KnowledgeModule } from '../domains/knowledge'
import { MediaModule } from '../domains/media'
import { CrmModule } from '../domains/crm'
import { ChecklistsModule } from '../domains/checklists'
import { EnglishModule } from '../domains/english'
import { CalendarModule } from '../domains/calendar'
import { FreelanceModule } from '../domains/freelance'
import { FinanceModule } from '../domains/finance'
import { JobsModule } from '../domains/jobs'
import { DevProjectsModule } from '../domains/dev-projects'
import { GithubService } from '../services/github-service'
import { AiService } from '../services/ai'
import { PlanAiService } from '../services/ai/plan-ai'
import { AiHttp } from '../services/ai/adapter'
import { AnthropicAdapter } from '../services/ai/anthropic'
import { OpenAiAdapter } from '../services/ai/openai'
import { ChatStore } from '../services/ai/chat-store'
import { GitClient } from '../services/git-client'
import { ScriptRunner } from '../system/script-runner'
import { createNpmProbe } from '../system/npm-probe'
import { WeeklyReviewService } from '../services/weekly-review-service'
import { LinkMetaService, nodeTransport } from '../services/link-meta'
import { fakeTransport } from '../services/link-meta/fake-transport'
import { ElectronSvgRasterizer } from '../system/svg-rasterizer'
import { ExchangeRateStore } from '../services/rates'
import { DayRateStore } from '../services/rates/day-store'
import { ContainerBase } from './base'

/** Every module of the app and the services built on them (fields keep their order: they build in it). */
export abstract class ContainerDomains extends ContainerBase {
  readonly boards = new BoardsModule(this.moduleCtx)
  readonly ideas = new IdeasModule(this.moduleCtx, this.boards)
  readonly knowledge = new KnowledgeModule(this.moduleCtx, () => this.linkMeta)
  /**
   * «Підтягувати дані сайтів»: a bookmark's site read in the background, only while the setting is on. e2e and
   * screenshots of an unpackaged build answer from a pretend internet (VAULT_FAKE_LINK_META=1): never a real request.
   */
  readonly linkMeta = new LinkMetaService({
    store: this.knowledge.bookmarkLinks,
    files: this.files,
    transport:
      !app.isPackaged && process.env.VAULT_FAKE_LINK_META === '1' ? fakeTransport : nodeTransport,
    // An SVG-only site's icon, drawn into a PNG in a window that can do nothing (never shown).
    rasterize: new ElectronSvgRasterizer(),
    enabled: () => this.config.settings.fetchLinkMeta,
    changed: () => this.bus.dataChanged(['bookmark'])
  })
  readonly media = new MediaModule(this.moduleCtx)
  /** Copies a secret and clears the clipboard after a while: accesses and the phone's pairing code. */
  readonly secretClipboard = new SecretClipboard(clipboard)
  readonly crm = new CrmModule(
    this.moduleCtx,
    this.timer,
    this.secretClipboard,
    new SshTerminal(this.outside.ssh)
  )
  readonly checklists = new ChecklistsModule(this.moduleCtx)
  readonly english = new EnglishModule(this.moduleCtx, () => ({
    newPerDay: this.config.settings.englishNewPerDay,
    reviewsPerDay: this.config.settings.englishReviewsPerDay
  }))
  readonly calendar = new CalendarModule(this.moduleCtx)
  readonly freelance = new FreelanceModule(this.moduleCtx, this.crm)
  /** The latest bank rates (RatesService in index.ts asks the bank and writes them). */
  readonly exchangeRates = new ExchangeRateStore(this.db)
  /** The rates of the days records need (DayRatesService fills them in): sums in the base currency. */
  readonly rateDays = new DayRateStore(this.db)
  readonly finance = new FinanceModule(this.moduleCtx, this.freelance, {
    // Switched off — no bank rate in the plans either (the stored ones would only grow old).
    autoRates: () => (this.config.settings.autoRates ? this.exchangeRates.all() : []),
    // Rates of past days are facts already kept: sums count with them whatever the setting.
    days: () => this.rateDays.all()
  })
  readonly jobs = new JobsModule(this.moduleCtx, this.calendar)
  readonly git = new GitClient()
  readonly scripts = new ScriptRunner(this.bus)
  readonly devProjects = new DevProjectsModule(
    this.moduleCtx,
    this.git,
    this.scripts,
    this.trash,
    this.outside,
    createNpmProbe()
  )
  readonly github = new GithubService(this.config, this.secrets)
  readonly ai = this.createAi()
  /** ШІ у фінпланах: sums and plan parameters only, shown to the person before they go. */
  readonly planAi = new PlanAiService({ ai: this.ai, plans: this.finance.plans })
  readonly aiChats = new ChatStore(this.paths.aiChatsFile)
  readonly review = new WeeklyReviewService(this.db, {
    registry: this.registry,
    finance: this.finance,
    calendar: this.calendar,
    boards: this.boards,
    jobs: this.jobs,
    freelance: this.freelance,
    dev: this.devProjects,
    git: this.git,
    time: this.timer
  })

  readonly exporter = new ExportService(this.db, this.paths, this.registry, this.tags, this.links)
  readonly calendarExport = new CalendarExportService(this.calendar, async (name) => {
    const res = await dialog.showSaveDialog(
      BrowserWindow.getFocusedWindow() ?? BrowserWindow.getAllWindows()[0],
      {
        title: 'Експорт календаря',
        defaultPath: join(app.getPath('documents'), name),
        filters: [{ name: 'Календар iCalendar', extensions: ['ics'] }]
      }
    )
    return res.canceled || !res.filePath ? null : res.filePath
  })
  readonly dashboard = new DashboardService(this.db, this.registry, this.pins, {
    boards: this.boards,
    calendar: this.calendar,
    timer: this.timer,
    english: this.english,
    ideas: this.ideas,
    knowledge: this.knowledge,
    checklists: this.checklists,
    trash: this.trash
  })

  /** AI on the person's key: two wire formats over net.fetch, records read through the registry. */
  protected createAi(): AiService {
    const http = new AiHttp((url, init) => net.fetch(url, init))
    return new AiService({
      store: this.config,
      secrets: this.secrets,
      adapters: { anthropic: new AnthropicAdapter(http), openai: new OpenAiAdapter(http) },
      records: {
        // The record's own text only (never indexOnly), and never a type kept from AI (debts).
        text: (ref) => this.registry.aiText(ref),
        tagsOf: (ref) => this.tags.forMany(ref.type, [ref.id]).get(ref.id) ?? [],
        allTags: () => this.tags.list()
      }
    })
  }
}
