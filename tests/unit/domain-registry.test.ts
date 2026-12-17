import { readdirSync } from 'node:fs'
import { resolve } from 'node:path'
import { matchRoutes } from 'react-router'
import { describe, expect, it } from 'vitest'
import { allRoutes, domains, overlays, provided, settingsCards } from '@/registry'
import type { Provides, RouteHandle } from '@/registry/types'
import { ALWAYS_SHOWN, GUIDE, HUBS, TOP_ITEMS } from '@/app/navigation'

/**
 * The route table of app/router.tsx before the registry (stage 4, L2), copied literally: path, the domain whose
 * `views` exported the page, the page export, the handle and KeyedById. The registry must reproduce it. Of the handle
 * only the skeleton kind and the hub count here: the rest of a route's shape (header, filters, list, cards) is the
 * skeleton's geometry, checked by `scripts/audit-cls.mjs`. Kinds changed since: the finance month tabs, «Сайти
 * вакансій» and «Мітки» are pages of cards (`overview`), «Клієнти й проєкти» opens on the client grid.
 */
/** What of a handle the table compares. */
const kindOf = (h: RouteHandle): RouteHandle => ({
  skeleton: h.skeleton,
  ...(h.hub ? { hub: h.hub } : {})
})
type Old = [path: string, domain: string, page: string, handle: RouteHandle, keyedById?: true]
const OLD_ROUTES: Old[] = [
  ['ideas', 'ideas', 'IdeasPage', { skeleton: 'list', filters: { chips: 5, tags: true } }],
  ['boards', 'boards', 'BoardsPage', { skeleton: 'grid' }],
  ['boards/:id', 'boards', 'BoardPage', { skeleton: 'board' }],
  ['cards/:id', 'boards', 'CardRedirect', { skeleton: 'board' }],
  ['claude', 'claude', 'ClaudePage', { skeleton: 'list', filters: { chips: 4, tags: true } }],
  [
    'libraries',
    'libraries',
    'LibrariesPage',
    { skeleton: 'grid', filters: { chips: 4, tags: true } }
  ],
  [
    'components',
    'components',
    'ComponentsPage',
    { skeleton: 'grid', filters: { chips: 0, tags: true } }
  ],
  ['components/:id', 'components', 'ComponentPage', { skeleton: 'detail' }],
  ['designs', 'designs', 'DesignsPage', { skeleton: 'grid', filters: { chips: 5, tags: true } }],
  ['designs/boards/:id', 'designs', 'MoodboardPage', { skeleton: 'detail' }],
  ['snippets', 'snippets', 'SnippetsPage', { skeleton: 'grid', filters: { chips: 4, tags: true } }],
  ['clients', 'crm', 'ClientsPage', { skeleton: 'grid' }],
  ['clients/:id', 'crm', 'ClientPage', { skeleton: 'detail' }, true],
  ['projects/:id', 'crm', 'ProjectPage', { skeleton: 'detail' }, true],
  [
    'checklists',
    'checklists',
    'ChecklistsPage',
    { skeleton: 'grid', filters: { chips: 2, tags: true } }
  ],
  ['checklists/:id', 'checklists', 'ChecklistPage', { skeleton: 'detail' }],
  ['problems', 'problems', 'ProblemsPage', { skeleton: 'list', filters: { chips: 3, tags: true } }],
  [
    'bookmarks',
    'bookmarks',
    'BookmarksPage',
    { skeleton: 'grid', filters: { chips: 4, tags: true } }
  ],
  ['english', 'english', 'EnglishPage', { skeleton: 'grid', filters: { chips: 5, tags: true } }],
  ['english/review', 'english', 'ReviewPage', { skeleton: 'focus' }],
  ['calendar', 'calendar', 'CalendarPage', { skeleton: 'calendar' }],
  ['freelance', 'freelance', 'FreelanceOverviewPage', { skeleton: 'overview' }],
  ['freelance/p/:platformId', 'freelance', 'PlatformPage', { skeleton: 'board' }],
  ['freelance/proposal/:id', 'freelance', 'ProposalRedirect', { skeleton: 'board' }],
  [
    'freelance/templates',
    'freelance',
    'TemplatesPage',
    { skeleton: 'list', filters: { chips: 5 } }
  ],
  [
    'freelance/portfolio',
    'freelance',
    'PortfolioPage',
    { skeleton: 'grid', filters: { chips: 1 } }
  ],
  ['freelance/flags', 'freelance', 'RedFlagsPage', { skeleton: 'list', filters: { chips: 0 } }],
  ['freelance/goals', 'freelance', 'GoalsPage', { skeleton: 'grid' }],
  ['freelance/calculator', 'freelance', 'CalculatorPage', { skeleton: 'form' }],
  ['finance', 'finance', 'FinanceOverviewPage', { skeleton: 'overview', hub: 'finance' }],
  ['finance/income', 'finance', 'IncomePage', { skeleton: 'overview', hub: 'finance' }],
  ['finance/expenses', 'finance', 'ExpensesPage', { skeleton: 'overview', hub: 'finance' }],
  ['finance/withdrawals', 'finance', 'WithdrawalsPage', { skeleton: 'overview', hub: 'finance' }],
  [
    'finance/debts',
    'finance',
    'DebtsPage',
    { skeleton: 'list', filters: { chips: 3 }, hub: 'finance' }
  ],
  ['finance/plans', 'finance', 'PlansPage', { skeleton: 'list', hub: 'finance' }],
  ['notes', 'notes', 'NotesPage', { skeleton: 'list', filters: { chips: 1, tags: true } }],
  ['knowledge', 'knowledge', 'KnowledgeOverviewPage', { skeleton: 'overview' }],
  ['jobs', 'jobs', 'JobsOverviewPage', { skeleton: 'overview' }],
  ['jobs/applications', 'jobs', 'ApplicationsPage', { skeleton: 'board' }],
  ['jobs/interviews', 'jobs', 'InterviewsPage', { skeleton: 'list' }],
  ['jobs/companies', 'jobs', 'CompaniesPage', { skeleton: 'list', filters: { chips: 0 } }],
  ['jobs/resumes', 'jobs', 'ResumesPage', { skeleton: 'grid' }],
  [
    'jobs/questions',
    'jobs',
    'QuestionsPage',
    { skeleton: 'list', filters: { chips: 3, tags: true } }
  ],
  ['jobs/questions/practice', 'jobs', 'PracticePage', { skeleton: 'focus' }],
  ['jobs/boards', 'jobs', 'JobBoardsPage', { skeleton: 'overview' }],
  ['jobs/stats', 'jobs', 'JobStatsPage', { skeleton: 'overview' }],
  ['dev', 'dev', 'DevProjectsPage', { skeleton: 'grid', filters: { chips: 3 } }],
  ['dev/github', 'dev', 'GithubPage', { skeleton: 'list' }],
  ['review', 'review', 'ReviewPage', { skeleton: 'overview' }],
  ['guide', 'guide', 'GuidePage', { skeleton: 'form' }],
  ['tags', 'tags', 'TagsPage', { skeleton: 'overview' }],
  ['trash', 'trash', 'TrashPage', { skeleton: 'list' }],
  ['settings', 'settings', 'SettingsPage', { skeleton: 'form' }]
]

const byPath = <T extends { path: string }>(list: readonly T[]): T[] =>
  [...list].sort((a, b) => (a.path < b.path ? -1 : 1))

/** The registry's routes in the shape of the old table (owner domain and page export read off the loader). */
function newTable(): Old[] {
  return domains().flatMap((d) =>
    (d.routes ?? []).map((r): Old => {
      const page = /\.then\(\s*\(?\s*(\w+)\s*\)?\s*=>\s*\1\.(\w+)\s*\)/.exec(String(r.page))?.[2]
      const row: Old = [r.path, d.id, page ?? '?', kindOf(r.handle)]
      if (r.keyedById) row.push(true)
      return row
    })
  )
}

describe('domain registry', () => {
  it('reads every domain folder, and each manifest id is its folder name', () => {
    const folders = readdirSync(resolve(__dirname, '../../src/renderer/src/domains'), {
      withFileTypes: true
    })
      .filter((e) => e.isDirectory())
      .map((e) => e.name)
      .sort()
    expect(domains().map((d) => d.id)).toEqual(folders)
  })

  it('reproduces the old route table: paths, owner domain, page export, handle, KeyedById', () => {
    const sort = (t: Old[]): Old[] => [...t].sort((a, b) => (a[0] < b[0] ? -1 : 1))
    const old = OLD_ROUTES.map(([path, domain, page, handle, ...rest]): Old => [
      path,
      domain,
      page,
      kindOf(handle),
      ...rest
    ])
    expect(sort(newTable())).toEqual(sort(old))
    expect(allRoutes()).toHaveLength(OLD_ROUTES.length)
  })

  it('every page loader dynamically imports its own domain views', () => {
    for (const d of domains()) {
      for (const r of d.routes ?? []) {
        // vitest rewrites `import('./views')` to `__vite_ssr_dynamic_import__("/src/…/domains/<d>/views/…")`.
        const own = new RegExp(`(import\\(['"]\\./views|/domains/${d.id}/views/)`)
        expect(String(r.page), `${d.id}:${r.path}`).toMatch(own)
      }
    }
  })

  it('matches every URL to the same route as the old table (order does not change matching)', () => {
    const shell = (routes: readonly { path: string }[]): { path: string }[] => [
      ...routes.map((r) => ({ path: r.path })),
      { path: '*' }
    ]
    const oldTree = [{ path: '/', children: shell(OLD_ROUTES.map(([path]) => ({ path }))) }]
    const newTree = [{ path: '/', children: shell(allRoutes()) }]
    const urls = [
      ...OLD_ROUTES.map(([path]) => `/${path.replace(/:\w+/g, 'x1')}`),
      '/nope',
      '/boards/x/y',
      '/finance/unknown'
    ]
    for (const url of urls) {
      const leaf = (tree: typeof oldTree): string | undefined =>
        matchRoutes(tree, url)?.at(-1)?.route.path
      expect(leaf(newTree), url).toBe(leaf(oldTree))
    }
  })

  it('has unique paths', () => {
    const paths = allRoutes().map((r) => r.path)
    expect(new Set(paths).size).toBe(paths.length)
    expect(byPath(allRoutes()).every((r) => !r.path.startsWith('/'))).toBe(true)
  })

  it('has a route for every menu path (hubs, top items, guide, always shown)', () => {
    const routed = new Set(['/', ...allRoutes().map((r) => `/${r.path}`)])
    const menu = [
      ...HUBS.flatMap((h) => [...(h.overview ? [h.overview] : []), ...h.items.map((i) => i.path)]),
      ...TOP_ITEMS.map((i) => i.path),
      GUIDE.path,
      ...ALWAYS_SHOWN
    ]
    expect(menu.filter((p) => !routed.has(p))).toEqual([])
  })

  it('has exactly one provider per Provides key', () => {
    const keys: (keyof Provides)[] = [
      'ideas.menu',
      'bookmarks.menu',
      'calendar.itemMenu',
      'boards.cardSheet',
      'finance.subscriptionDialog'
    ]
    const declared = new Set(domains().flatMap((d) => Object.keys(d.provides ?? {})))
    expect([...declared].sort()).toEqual([...keys].sort())
    for (const key of keys) {
      const owners = domains().filter((d) => d.provides?.[key] !== undefined)
      expect(owners, key).toHaveLength(1)
      expect(provided(key)).toBeDefined()
    }
    expect(provided('ideas.menu').title).toBeTypeOf('function')
    expect(provided('boards.cardSheet')).toBeTypeOf('function')
  })

  it('has unique settings-card and overlay ids; cards come by order', () => {
    const cards = settingsCards()
    expect(cards.map((c) => c.id)).toEqual([
      'timer',
      'github',
      'extension',
      'telegram',
      'phone',
      'bookmarks',
      'rates'
    ])
    expect(new Set(cards.map((c) => c.id)).size).toBe(cards.length)
    const shown = overlays()
    expect(shown.map((o) => o.id)).toEqual(['platform-dialog', 'whats-new', 'restore-secrets'])
    expect(new Set(shown.map((o) => o.id)).size).toBe(shown.length)
  })
})
