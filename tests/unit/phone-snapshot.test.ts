/**
 * What goes to the phone: only the chosen sections, field by field. Never an access record or any secret, a local
 * project, a trashed record, a picture or file path — checked on a real database (CRM, checklists, templates) and on
 * stand-in sources whose records carry secret-looking extra fields.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { PhoneSources } from '@main/services/phone/sources'
import { MentionService } from '@main/services/mention-service'
import { PinService } from '@main/services/pin-service'
import { PHONE_SECTIONS, snapshotSchema, type PhoneSection } from '@shared/domain/phone/snapshot'
import { openVault, type Vault } from './support/vault'

vi.mock('electron', async () => (await import('./support/electron-mock')).electronMock)
vi.mock('@main/core/logger', async () => (await import('./support/electron-mock')).loggerMock)

const { buildSnapshot } = await import('@main/services/phone/snapshot-builder')

const SECRET = 'SECRET-must-not-leave'
const NOW = new Date(2026, 11, 10, 12).getTime()

/** Fields a record might grow one day: none of them may reach the phone. */
const leaky = {
  password: SECRET,
  secret: SECRET,
  secrets: SECRET,
  token: SECRET,
  adminUrl: `https://${SECRET}.example`,
  faviconPath: `files/${SECRET}.png`,
  imagePath: `files/${SECRET}.png`,
  coverPath: `files/${SECRET}.png`,
  credential: { id: 'c', label: SECRET },
  deletedAt: null
}

/** Plain values for every field a section lists (each stub overrides what it checks). */
const text = Object.fromEntries(
  (
    'title description kind situation purpose trigger note bodyName body name company email phone messenger ' +
    'website country status currency notes howToCommunicate billing repoUrl stagingUrl prodUrl folder summary ' +
    'content url npmUrl githubUrl docsUrl installCmd term translation transcription example exampleTranslation ' +
    'context stage category topic question answer lang direction ratePeriod projectTitle period deadline startMonth debtOrder'
  )
    .split(' ')
    .map((k) => [k, ''])
)
const numbers = Object.fromEntries(
  (
    'total done impact projectCount activeProjectCount rate fixedPrice trackedMinutes outstandingAmount ' +
    'overduePayments amount at gross fee net paidAt billingDay billingMonth balance startBalance paidThisMonth ' +
    'charged progress rating difficulty saved'
  )
    .split(' ')
    .map((k) => [k, 0])
)
const filler = {
  ...text,
  ...numbers,
  works: false,
  reading: false,
  active: true,
  essential: false,
  ownExpense: true,
  versions: [],
  paid: {},
  outstanding: {},
  overdue: {},
  clientId: null,
  clientName: null,
  platformName: null,
  siteName: null,
  startAt: null,
  dueAt: null,
  closedAt: null,
  payDay: null,
  minPayment: null,
  cushionMonths: null,
  required: null,
  nextDueAt: null
}

const base = {
  ...filler,
  id: 'r1',
  createdAt: 1,
  updatedAt: 2,
  tags: [{ id: 't', name: 'робота' }],
  ...leaky
}
const listOf =
  <T>(row: object) =>
  async (): Promise<T[]> => [row as unknown as T]

const money = { UAH: 100 }
const month = {
  month: '2026-12',
  incomeTotal: money,
  net: money,
  otherIncome: money,
  expenses: money,
  creditPurchases: {},
  profit: money,
  expensesByCategory: [{ category: 'fun', amount: 1, currency: 'UAH', ...leaky }],
  income: [],
  inBase: {
    base: 'UAH',
    ...leaky,
    income: { base: 'UAH', total: 100, parts: [], pending: {}, ...leaky },
    spent: { base: 'UAH', total: 100, parts: [], pending: { USD: 5 }, ...leaky },
    profit: { base: 'UAH', total: 0, parts: [], pending: {}, ...leaky },
    byCategory: [
      { category: 'fun', money: { base: 'UAH', total: 1, parts: [], pending: {}, ...leaky } }
    ]
  },
  ...leaky
}

/** Every source the builder may read, each returning one record with the leaky extras. */
function stubSources(): PhoneSources {
  return {
    checklists: {
      list: listOf({ ...base, title: 'Реліз', description: '', kind: 'run', total: 1, done: 0 }),
      get: async () =>
        ({
          ...base,
          title: 'Реліз',
          items: [{ id: 'i', text: 'Зібрати', hint: '', section: '', done: false, ...leaky }]
        }) as never
    },
    templates: {
      list: listOf({
        ...base,
        title: 'Відгук',
        body: 'Текст',
        bodyName: '',
        versions: [],
        note: ''
      })
    },
    clients: { list: listOf({ ...base, name: 'ТОВ', paid: money, outstanding: {}, overdue: {} }) },
    projects: { list: listOf({ ...base, title: 'Сайт', paid: money }) },
    finance: {
      month: async () => month as never,
      incomes: listOf({ ...base, title: 'Зарплата', amount: 10, currency: 'UAH', kind: 'salary' }),
      income: listOf({
        ...base,
        paymentId: 'p',
        projectTitle: 'Сайт',
        gross: 10,
        fee: 1,
        net: 9,
        ...leaky
      }),
      regularIncomes: listOf({
        ...base,
        title: 'Зарплата',
        amount: 1000,
        currency: 'UAH',
        kind: 'salary',
        period: 'week',
        day: 1,
        weekday: 5,
        everyWeeks: 2,
        weekdaysOnly: false,
        startedAt: null
      }),
      regularIncomeMonth: listOf({
        ...base,
        title: 'Зарплата',
        key: '2026-12-04',
        dueAt: NOW,
        incomeId: 'i1',
        receivedAmount: 900,
        receivedCurrency: 'UAH',
        receivedAt: NOW
      }),
      expenses: listOf({ ...base, title: 'Кава', subscriptionId: null, debtId: 'd' }),
      subscriptions: listOf({ ...base, title: 'Хостинг', url: `https://${SECRET}.example` }),
      subscriptionMonth: listOf({
        ...base,
        title: 'Хостинг',
        url: `https://${SECRET}.example`,
        dueAt: NOW,
        expenseId: 'e1',
        paidAmount: 90
      }),
      withdrawals: listOf({
        ...base,
        platformId: 'pl',
        amount: 100,
        currency: 'USD',
        fee: 2,
        rate: 41,
        receivedCurrency: 'UAH',
        received: 4018,
        method: 'Payoneer',
        at: NOW,
        note: ''
      }),
      overview: async () =>
        ({
          months: [],
          monthlySubscriptions: {},
          platformBalances: [
            { platformId: 'pl', name: 'Upwork', currency: 'USD', balance: 250, ...leaky }
          ],
          ...leaky
        }) as never,
      livingLimits: listOf({ ...base, category: 'groceries', currency: 'UAH', amount: 8000 }),
      living: async ({ month: m }) =>
        ({
          month: m,
          rows: [
            {
              limitId: 'l1',
              category: 'groceries',
              currency: 'UAH',
              limit: 8000,
              spent: 2500,
              otherCurrencies: {},
              ...leaky
            }
          ],
          budget: { UAH: 8000 },
          spent: { UAH: 2500 },
          ...leaky
        }) as never
    },
    debts: {
      list: listOf({ ...base, title: 'Кредитка', balance: 500, overdue: null }),
      history: listOf({
        ...base,
        debtId: 'd',
        kind: 'repay',
        at: NOW,
        amount: 100,
        charge: null,
        spent: null,
        spentCurrency: null,
        forMonth: null,
        note: 'Див. [Відпустка](vault:finplan/f1)',
        delta: -100,
        balanceAfter: 400,
        charged: 0
      }),
      summary: async () =>
        ({
          count: 1,
          owe: money,
          owed: {},
          dueThisMonth: {},
          next: {
            id: 'd',
            title: 'Кредитка',
            at: NOW,
            amount: 1,
            currency: 'UAH',
            overdue: false,
            ...leaky
          },
          closedCount: 0,
          ...leaky
        }) as never
    },
    plans: {
      list: listOf({ ...base, title: 'Відпустка', kind: 'save', amount: 1000, saved: 100 }),
      context: async () => ({ broken: true }) as never
    },
    ideas: { list: listOf({ ...base, title: 'Ідея', body: '', status: 'new', impact: 3 }) },
    notes: { list: listOf({ ...base, title: 'Нотатка', body: 'тіло', folder: '' }) },
    claude: { list: listOf({ ...base, title: 'Промпт', content: '…' }) },
    libraries: { list: listOf({ ...base, name: 'zod' }) },
    events: {
      feed: async () =>
        [
          {
            key: 'event:r1:1',
            source: 'event',
            ref: { type: 'event', id: 'r1' },
            title: 'Дзвінок',
            startAt: NOW,
            endAt: null,
            allDay: false,
            color: null,
            done: false,
            ...leaky
          },
          {
            key: 'credential:c',
            source: 'credential',
            ref: { type: 'credential', id: 'c' },
            title: SECRET,
            startAt: NOW,
            endAt: null,
            allDay: true,
            color: null,
            done: false
          }
        ] as never,
      get: async () =>
        ({
          ...base,
          title: 'Дзвінок',
          startAt: NOW,
          endAt: null,
          allDay: false,
          remindMinutes: 15,
          remind2Minutes: null,
          recurrence: 'none',
          sourceType: null
        }) as never
    },
    cards: { get: async () => null },
    boards: {
      list: listOf({ ...base, title: 'Робота', archived: false }),
      details: async () =>
        ({
          board: { ...base, title: 'Робота' },
          columns: [
            { id: 'c1', boardId: 'r1', title: 'Готово', isDone: true, position: 1, ...leaky }
          ],
          cards: [
            {
              ...base,
              boardId: 'r1',
              columnId: 'c1',
              priority: 'none',
              completedAt: NOW,
              checklistTotal: 0,
              checklistDone: 0,
              repeat: null
            }
          ]
        }) as never
    },
    problems: {
      list: listOf({
        ...base,
        title: 'Hover',
        solution: '',
        cause: '',
        errorText: '',
        resolved: true
      })
    },
    bookmarks: { list: listOf({ ...base, title: 'Стаття', url: 'https://example.com' }) },
    english: { list: listOf({ ...base, term: 'word', translation: 'слово' }) },
    jobs: {
      questions: listOf({ ...base, question: 'Що таке замикання?', answer: '…' }),
      list: listOf({
        ...base,
        company: 'Bloom',
        companyId: null,
        appliedAt: NOW,
        salaryMin: null,
        salaryMax: null,
        format: 'remote',
        location: '',
        contact: '',
        followUpAt: null,
        coverLetter: SECRET,
        stageCount: 1
      }),
      get: async () =>
        ({
          ...base,
          stages: [
            {
              ...base,
              applicationId: 'r1',
              kind: 'hr',
              at: NOW,
              durationMin: 60,
              deadlineAt: null,
              status: 'planned',
              location: '',
              interviewers: '',
              notes: ''
            }
          ]
        }) as never,
      companies: listOf({ ...base, name: 'Bloom' })
    },
    platforms: { list: async () => [] },
    proposals: {
      list: listOf({
        ...base,
        platformId: 'pl',
        jobTitle: 'Shopify',
        jobUrl: '',
        niche: '',
        sentAt: NOW,
        bidType: 'fixed',
        bidAmount: 300,
        clientName: '',
        clientCountry: '',
        coverLetter: '',
        starred: false
      })
    },
    redflags: {
      list: listOf({ ...base, title: 'Поза платформою', signs: '', action: '', severity: 3 })
    },
    goals: {
      progress: async () =>
        [
          {
            ...base,
            metric: 'proposals',
            period: 'week',
            target: 10,
            current: 3,
            ratio: 0.3,
            platformId: null,
            periodStart: NOW,
            periodEnd: NOW
          }
        ] as never
    },
    cases: {
      list: listOf({ ...base, title: 'Магазин', niche: '', client: '', stack: '', url: '' })
    },
    timer: {
      running: async () => null,
      summary: async () => ({ totalMinutes: 42, billableMinutes: 42, count: 1 })
    },
    pins: { refs: async () => [] },
    mentions: {
      resolve: async (refs) => refs.map((r) => ({ ...r, title: '', state: 'live' as const }))
    }
  }
}

describe('phone snapshot: stand-in sources', () => {
  it('holds only the listed fields of every section', async () => {
    const snap = await buildSnapshot(stubSources(), PHONE_SECTIONS, NOW, '0.1.0')
    const json = JSON.stringify(snap)
    expect(json).not.toContain(SECRET)
    expect(json).not.toContain('deletedAt')
    expect(json).not.toContain('createdAt":1,')
    expect(Object.keys(snap.sections).sort()).toEqual([...PHONE_SECTIONS].sort())
    expect(snap.sections.notes?.[0]).toMatchObject({ title: 'Нотатка', tags: ['робота'] })
    expect(snap.sections.expenses?.items[0]).toMatchObject({ debt: true, regular: false })
    // The page's regular payments of every month, paid or not: ids, days and sums only.
    expect(snap.sections.expenses?.regularMonths).toHaveLength(12)
    expect(snap.sections.expenses?.regularMonths?.[0].rows).toEqual([
      { id: expect.any(String), dueAt: NOW, paid: true, paidAmount: 90 }
    ])
    expect(snap.sections.debts?.items[0].balance).toBe(500)
    // The plan engine could not count this context: the plan still goes, without numbers.
    expect(snap.sections.plans?.items[0]).toMatchObject({ title: 'Відпустка', status: 'unknown' })
    expect(snap.sections.income?.months).toHaveLength(12)
    // «Виплати з платформ», «Гроші на платформах», «На життя» of every month, a debt's history: their fields only.
    expect(snap.sections.income?.withdrawals?.[0]).toMatchObject({
      amount: 100,
      fee: 2,
      received: 4018
    })
    expect(snap.sections.income?.platforms).toEqual([
      { platformId: 'pl', name: 'Upwork', currency: 'USD', balance: 250 }
    ])
    expect(snap.sections.expenses?.living).toHaveLength(12)
    expect(snap.sections.expenses?.living?.[0].rows[0]).toMatchObject({ limit: 8000, spent: 2500 })
    expect(snap.sections.debts?.items[0].history?.[0]).toMatchObject({
      delta: -100,
      balanceAfter: 400
    })
    expect(snapshotSchema.safeParse(JSON.parse(json)).success).toBe(true)
  })

  it('carries the colours of the tags it uses: palette hex only', async () => {
    const src = stubSources()
    const tags = [
      { id: 'a', name: 'робота', color: '#7C8CF8' },
      { id: 'b', name: 'без кольору', color: null },
      { id: 'c', name: 'дивна', color: `url(https://${SECRET}.example)` }
    ]
    src.notes.list = listOf({ ...base, tags, title: 'Нотатка', body: '', folder: '' })
    const snap = await buildSnapshot(src, ['notes'], NOW, 't')
    expect(snap.sections.notes?.[0].tags).toEqual(['робота', 'без кольору', 'дивна'])
    expect(snap.tagColors).toEqual({ робота: '#7c8cf8' })
    expect(JSON.stringify(snap)).not.toContain(SECRET)
    // A snapshot of an older Vault has no colours and still reads.
    expect(snapshotSchema.safeParse({ ...snap, tagColors: undefined }).success).toBe(true)
  })

  it('Фінплани without Борги: no debt payoff plan (its sums are the debts’)', async () => {
    const src = stubSources()
    src.plans.list = async () =>
      [
        { ...base, id: 's', title: 'Відпустка', kind: 'save', amount: 1000, saved: 100 },
        { ...base, id: 'p', title: 'Закрити борги', kind: 'payoff', amount: null, saved: 0 }
      ] as never
    const titles = async (sections: PhoneSection[]): Promise<string[] | undefined> =>
      (await buildSnapshot(src, sections, NOW, 't')).sections.plans?.items.map((p) => p.title)
    expect(await titles(['plans'])).toEqual(['Відпустка'])
    expect(await titles(['plans', 'debts'])).toEqual(['Відпустка', 'Закрити борги'])
  })

  it('sections that were not chosen are neither read nor sent', async () => {
    const src = stubSources()
    const read = vi.fn(src.debts.list)
    src.debts.list = read
    const snap = await buildSnapshot(src, ['notes'], NOW, '0.1.0')
    expect(Object.keys(snap.sections)).toEqual(['notes'])
    expect(read).not.toHaveBeenCalled()
  })
})

describe('phone snapshot: names of records the phone never shows', () => {
  const body =
    'Див. [Клієнтський сервер](vault:devProject/p1), [Монобанк](vault:debt/d1), ' +
    '[Відпустка](vault:finplan/f1) і [Ідея](vault:idea/i1)'

  it('local projects always, debts and plans when their sections are off', async () => {
    const src = stubSources()
    src.notes.list = listOf({ ...base, title: 'Нотатка', body, folder: '' })
    src.finance.expenses = listOf({
      ...base,
      title: 'Відсотки: Монобанк',
      category: 'interest',
      subscriptionId: null,
      debtId: 'd1'
    })
    const off = JSON.stringify(await buildSnapshot(src, ['notes', 'expenses'], NOW, 't'))
    // A debt's history goes with Борги only; its links to plans hide while Фінплани is off.
    expect(off).not.toContain('balanceAfter')
    const debtsOnly = JSON.stringify(await buildSnapshot(src, ['debts'], NOW, 't'))
    expect(debtsOnly).toContain('balanceAfter')
    expect(debtsOnly).not.toContain('finplan/f1')
    for (const name of ['Клієнтський сервер', 'Монобанк', 'Відпустка', 'devProject/p1', 'debt/d1'])
      expect(off).not.toContain(name)
    expect(off).toContain('[Ідея](vault:idea/i1)')
    expect(off).toContain('[прихований запис]')
    const on = JSON.stringify(
      await buildSnapshot(src, ['notes', 'expenses', 'debts', 'plans'], NOW, 't')
    )
    expect(on).toContain('[Монобанк](vault:debt/d1)')
    expect(on).toContain('Відсотки: Монобанк')
    expect(on).toContain('[Відпустка](vault:finplan/f1)')
    expect(on).not.toContain('Клієнтський сервер')
  })
})

describe('phone snapshot: a real database', () => {
  let v: Vault
  beforeEach(() => {
    v = openVault()
  })
  afterEach(() => v.close())

  /** The real modules for the sections the test helper has; the rest — empty. */
  function sources(): PhoneSources {
    const none = async (): Promise<never[]> => []
    const stub = stubSources()
    return {
      ...stub,
      checklists: v.api.checklists,
      templates: v.api.templates,
      clients: v.api.clients,
      projects: v.api.projects,
      ideas: { list: none },
      notes: { list: none },
      timer: v.api.timer
    }
  }

  it("carries the computer's running timer only on a record the phone shows, and a run's time", async () => {
    const run = await v.api.checklists.create({ title: 'Реліз', kind: 'run' })
    await v.api.timer.create({ type: 'checklist', id: run.id, startedAt: 0, endedAt: 90 * 60_000 })
    await v.api.timer.start({ type: 'checklist', id: run.id })
    const snap = await buildSnapshot(sources(), ['checklists'], NOW, 't')
    expect(snap.timer).toEqual({
      type: 'checklist',
      id: run.id,
      title: 'Реліз',
      startedAt: expect.any(Number)
    })
    expect(snap.sections.checklists?.[0].trackedMinutes).toBeGreaterThanOrEqual(90)
    // Its section is not sent: no timer either.
    expect((await buildSnapshot(sources(), ['notes'], NOW, 't')).timer).toBeUndefined()
    // A card's timer is not the phone's business.
    const board = await v.api.boards.create({ title: 'Дошка' })
    const [col] = v.boards.columns(board.id)
    const card = await v.api.cards.create({ boardId: board.id, columnId: col.id, title: 'Картка' })
    await v.api.timer.start({ type: 'card', id: card.id })
    expect((await buildSnapshot(sources(), ['checklists'], NOW, 't')).timer).toBeUndefined()
  })

  it('accesses of clients and projects never reach the phone', async () => {
    const client = await v.api.clients.create({ name: 'Клієнт' })
    const project = await v.api.projects.create({ title: 'Магазин', clientId: client.id })
    await v.crm.credentialsApi().create({
      kind: 'account',
      projectId: project.id,
      label: 'Адмінка',
      url: 'https://admin.shop.example',
      login: 'owner-login-x',
      secret: 'hunter2-password-x'
    })
    const json = JSON.stringify(await buildSnapshot(sources(), ['clients'], NOW, 't'))
    expect(json).toContain('Магазин')
    for (const s of ['hunter2-password-x', 'owner-login-x', 'admin.shop.example', 'Адмінка'])
      expect(json).not.toContain(s)
  })

  it('trashed records stay on the computer; checklist items come along', async () => {
    const kept = await v.api.checklists.create({ title: 'Перед релізом', kind: 'run' })
    await v.api.checklists.addItem({ checklistId: kept.id, text: 'Прогнати тести' })
    const gone = await v.api.checklists.create({ title: 'Стара перевірка' })
    await v.api.checklists.remove(gone.id)
    const t = await v.api.templates.create({ title: 'Видалений шаблон', body: 'x' })
    await v.api.templates.remove(t.id)
    const snap = await buildSnapshot(sources(), ['checklists', 'templates'], NOW, 't')
    const json = JSON.stringify(snap)
    expect(json).not.toContain('Стара перевірка')
    expect(json).not.toContain('Видалений шаблон')
    const list = snap.sections.checklists?.find((c) => c.title === 'Перед релізом')
    expect(list?.items.map((i) => i.text)).toEqual(['Прогнати тести'])
  })

  it('a link to a record in the trash loses its name, one to a live record keeps it', async () => {
    const live = await v.api.checklists.create({ title: 'Живий чек-лист' })
    const gone = await v.api.checklists.create({ title: 'Таємний план звільнення' })
    await v.api.checklists.remove(gone.id)
    const text = `[Живий чек-лист](vault:checklist/${live.id}) і [Таємний план звільнення](vault:checklist/${gone.id})`
    await v.api.templates.create({ title: 'Відгук', body: text })
    const mentions = new MentionService(v.db, v.registry).api()
    const resolve = vi.fn(mentions.resolve)
    const snap = await buildSnapshot(
      { ...sources(), mentions: { resolve } },
      ['templates'],
      NOW,
      't'
    )
    const json = JSON.stringify(snap)
    expect(json).toContain(`[Живий чек-лист](vault:checklist/${live.id})`)
    expect(json).not.toContain('Таємний план')
    expect(json).not.toContain(gone.id)
    expect(json).toContain('[прихований запис]')
    // One lookup for the whole snapshot.
    expect(resolve).toHaveBeenCalledTimes(1)
  })

  it('carries «Обране» and the platforms for the phone filters', async () => {
    const upwork = await v.api.platforms.create({ name: 'Upwork', color: '#14a800', notes: SECRET })
    const client = await v.api.clients.create({ name: 'Клієнт', platformId: upwork.id })
    await v.api.projects.create({ title: 'Магазин', clientId: client.id, platformId: upwork.id })
    await v.api.projects.create({ title: 'Напряму', clientId: client.id })
    const fav = await v.api.checklists.create({ title: 'Обраний' })
    await v.api.checklists.create({ title: 'Звичайний' })
    const pins = new PinService(v.db, v.registry)
    pins.toggle({ type: 'checklist', id: fav.id }, 'favorite')
    const src = { ...sources(), platforms: v.api.platforms, pins: pins.api() }
    const snap = await buildSnapshot(src, ['clients', 'checklists'], NOW, 't')
    expect(JSON.stringify(snap)).not.toContain(SECRET)
    const clients = snap.sections.clients
    expect(clients?.platforms).toEqual([{ id: upwork.id, name: 'Upwork', color: '#14a800' }])
    expect(clients?.clients[0].platformId).toBe(upwork.id)
    expect(clients?.projects.map((p) => [p.title, p.platformId]).sort()).toEqual([
      ['Магазин', upwork.id],
      ['Напряму', null]
    ])
    const lists = snap.sections.checklists ?? []
    expect(Object.fromEntries(lists.map((c) => [c.title, c.favorite]))).toEqual({
      Обраний: true,
      Звичайний: false
    })
    // A snapshot of an older Vault has none of these and still reads.
    const old = JSON.parse(JSON.stringify(snap)) as typeof snap
    delete old.sections.clients?.platforms
    for (const c of old.sections.checklists ?? []) delete c.favorite
    expect(snapshotSchema.safeParse(old).success).toBe(true)
  })

  it('the builder cannot even ask for accesses, local projects or files', () => {
    const keys = Object.keys(sources())
    for (const k of ['credentials', 'devProjects', 'files', 'designs', 'components', 'snippets'])
      expect(keys).not.toContain(k)
  })
})
