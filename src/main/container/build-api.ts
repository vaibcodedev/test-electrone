import { clipboard } from 'electron'
import { openPathOrThrow } from '../core/open-path'
import type { Api, CaptureApi } from '@shared/api'
import { pairAnswerSchema } from '@shared/domain/dev'
import { createEach, ImportService } from '../services/import-service'
import { QuickAddService } from '../services/quick-add-service'
import { AiChatService } from '../services/ai/chat'
import { AiActionRunner, type AiActionApi as AiActionRunnerApi } from '../services/ai/actions'
import { RegistryRecordWriter } from '../services/ai/record-writer'
import { registryChatBase } from '../services/ai/chat-base'
import { QueryExpander } from '../services/ai/query-expansion'
import { aiSafeText } from '@shared/wikilinks'
import { AppApiFactory } from '../system/app-api'
import { timerApi } from '../services/timer/timer-api'
import type { Container } from './index'

/**
 * «Чат ШІ»: reads the base through the registry and the search index (live records only), creates records
 * through the module APIs, edits through the registry; every window hears about a change.
 */
function createAiChat(c: Container, api: AiActionRunnerApi): AiChatService {
  const liveBoards = (): { id: string; title: string }[] =>
    c.boards
      .listBoards({ limit: 50 })
      .filter((b) => !b.archived)
      .map((b) => ({ id: b.id, title: b.title }))
  return new AiChatService({
    ai: c.ai,
    history: c.aiChats,
    base: registryChatBase({
      registry: c.registry,
      search: c.search,
      // A board named with a debt link would carry its label: the same cleaning as record text.
      boards: () => liveBoards().map((b) => aiSafeText(b.title))
    }),
    actions: new AiActionRunner({
      api,
      boards: { list: liveBoards, columns: (id) => c.boards.columns(id) },
      records: new RegistryRecordWriter({
        ctx: c.db,
        registry: c.registry,
        tags: c.tags,
        search: c.search,
        revisions: c.revisions,
        trash: c.trash
      })
    }),
    // «Розумний пошук по базі»: only the question goes to the model; a switch in the AI settings.
    expander: new QueryExpander({
      ai: c.ai,
      state: () => {
        const s = c.ai.status()
        return {
          enabled: s.ready && s.settings.smartSearch,
          consented: s.consented,
          connection: `${s.settings.preset}|${s.baseUrl}|${s.model}`
        }
      }
    }),
    changed: (type) => c.bus.dataChanged([type])
  })
}

/** Settings → «Розширення для Chrome»: key, pairing answers, the extension folder. */
function captureApi(c: Container): CaptureApi {
  return {
    info: async () => c.capture.info(),
    regenerateKey: async () => {
      c.capture.regenerate()
      return c.capture.info()
    },
    openExtensionDir: async () => {
      await c.extensionFolder.sync()
      await openPathOrThrow(
        c.outside,
        c.capture.extensionDir,
        'Папку розширення не знайдено — перевстановіть Vault'
      )
    },
    installExtension: async () => {
      await c.extensionFolder.sync()
      const dir = c.capture.extensionDir
      // Electron 44: the W3C-style async clipboard.
      await clipboard.writeText(dir)
      return { dir, browserOpened: await c.outside.openChromeExtensions() }
    },
    pairRequest: async () => c.capture.pendingPair(),
    answerPair: async (input) => c.capture.answerPair(pairAnswerSchema.parse(input))
  }
}

/** The api object main serves: each namespace from its module, the import registry, the AI chat. */
export function buildApi(c: Container): Api {
  const modulesApi = {
    ideas: c.ideas.api(),
    boards: c.boards.boardsApi(),
    cards: c.boards.cardsApi(),
    claude: c.knowledge.claudeApi(),
    libraries: c.knowledge.librariesApi(),
    components: c.media.componentsApi(),
    designs: c.media.designsApi(),
    moodboards: c.media.moodboardsApi(),
    snippets: c.knowledge.snippetsApi(),
    clients: c.crm.clientsApi(),
    projects: c.crm.projectsApi(),
    credentials: c.crm.credentialsApi(),
    time: c.crm.timeApi(),
    timer: timerApi(c.timer),
    payments: c.crm.paymentsApi(),
    checklists: c.checklists.api(),
    problems: c.knowledge.problemsApi(),
    bookmarks: c.knowledge.bookmarksApi(),
    knowledge: c.knowledge.knowledgeApi(),
    english: c.english.api(),
    events: { ...c.calendar.api(), ...c.calendarExport.api() },
    notes: c.knowledge.notesApi(),
    platforms: c.freelance.platformsApi(),
    proposals: c.freelance.proposalsApi(),
    credits: c.freelance.creditsApi(),
    templates: c.freelance.templatesApi(),
    cases: c.freelance.casesApi(),
    redflags: c.freelance.redFlagsApi(),
    goals: c.freelance.goalsApi(),
    freelance: c.freelance.freelanceApi(),
    finance: c.finance.api(),
    debts: c.finance.debts.api(),
    plans: c.finance.plans.api(),
    rates: c.rates.api(),
    jobs: c.jobs.api(),
    devProjects: c.devProjects.api(),
    github: c.github.api(() => c.devProjects.repoIndex()),
    ai: c.ai.api(),
    planAi: c.planAi.api(),
    review: c.review.api(),
    capture: captureApi(c),
    telegram: c.telegram.api(),
    phone: c.phone.api()
  }
  const quickAdd = new QuickAddService(modulesApi, c.db)

  // JSON import: each module registers how to create its records (ImportService has no per-kind code).
  // Tags come by name: matched to the existing ones (any case) or created, inside the import's savepoint.
  const importer = new ImportService(c.db, c.tags)
  importer.register('checklist', createEach(modulesApi.checklists.importTemplate))
  importer.register('question', createEach(modulesApi.jobs.createQuestion))
  // The same word or link already in Vault (or twice in the file) is skipped, as «Імпорт слів» and pasting a link do.
  importer.register(
    'word',
    createEach(modulesApi.english.create, () => c.english.duplicateTerms())
  )
  importer.register('snippet', createEach(modulesApi.snippets.create))
  importer.register('template', createEach(modulesApi.templates.create))
  importer.register('redflag', createEach(modulesApi.redflags.create))
  importer.register('idea', createEach(modulesApi.ideas.create))
  importer.register(
    'bookmark',
    createEach(modulesApi.bookmarks.create, () => c.knowledge.bookmarkLinks.duplicateLinks())
  )
  importer.register('library', createEach(modulesApi.libraries.create))
  importer.register('note', createEach(modulesApi.notes.create))
  importer.register('problem', createEach(modulesApi.problems.create))
  importer.register('claude', createEach(modulesApi.claude.create))
  // createCompany would hand back the card of the same name: skipped and counted instead of «created».
  importer.register(
    'company',
    createEach(modulesApi.jobs.createCompany, () => c.jobs.duplicateCompanies())
  )
  importer.register('case', createEach(modulesApi.cases.create))
  importer.register('component', createEach(modulesApi.components.create))
  const appApi = new AppApiFactory({
    paths: c.paths,
    config: c.config,
    shortcuts: c.shortcuts,
    updater: c.updater,
    windows: c.windows,
    dashboard: c.dashboard,
    quickAdd,
    outside: c.outside
  })

  return {
    ...modulesApi,
    aiChat: createAiChat(c, modulesApi).api(),
    importer: { run: async (args) => importer.run(args) },
    tags: c.tags.api(),
    links: c.links.api(),
    mentions: c.mentions.api(),
    pins: c.pins.api(),
    search: c.search.api((limit, types) => c.dashboard.recent(limit, types)),
    records: c.revisions.api(c.bus),
    trash: c.trash.api(c.bus),
    files: c.attachments.api(),
    backup: c.backup.api(c.exporter),
    storage: c.storage.api(),
    settings: appApi.settings(),
    updates: appApi.updates(),
    whatsNew: { state: async () => c.whatsNew.state(), dismiss: async () => c.whatsNew.dismiss() },
    app: appApi.app(),
    textMenu: c.textMenu.api(),
    sandbox: c.sandbox.api()
  }
}
