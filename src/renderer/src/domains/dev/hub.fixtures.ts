import type { DepsReport } from '@shared/domain/dev-deps'
import type { LinkSuggestion, ProjectRelated } from '@shared/domain/dev-hub'
import { DAY, T0 } from '@/lib/storybook/sample-data'

/** What a project's «Пов’язане» tab shows: linked records, one only by the tag, one both. */
export const RELATED: ProjectRelated = {
  tag: { id: 't1', name: 'vault-landing' },
  items: [
    {
      type: 'board',
      id: 'b1',
      title: 'Лендінг: релізи',
      subtitle: '12 карток',
      updatedAt: T0 - DAY,
      linkId: 'l1',
      viaTag: false
    },
    {
      type: 'note',
      id: 'n1',
      title: 'Як деплоїти на Vercel',
      updatedAt: T0 - 2 * DAY,
      linkId: 'l2',
      viaTag: true
    },
    {
      type: 'snippet',
      id: 's1',
      title: 'useScrollSpy',
      subtitle: 'TypeScript',
      updatedAt: T0 - 3 * DAY,
      linkId: null,
      viaTag: true
    },
    {
      type: 'problem',
      id: 'f1',
      title: 'Hydration mismatch у футері',
      updatedAt: T0 - 5 * DAY,
      linkId: 'l3',
      viaTag: false
    },
    {
      type: 'bookmark',
      id: 'k1',
      title: 'Vite: env variables',
      subtitle: 'vite.dev',
      updatedAt: T0 - 9 * DAY,
      linkId: 'l4',
      viaTag: false
    }
  ]
}

export const RELATED_EMPTY: ProjectRelated = { tag: null, items: [] }

export const SUGGESTIONS: LinkSuggestion[] = [
  { type: 'idea', id: 'i1', title: 'Темна тема для vault-landing', updatedAt: T0 - DAY },
  { type: 'card', id: 'c1', title: 'vault-landing: форма підписки', subtitle: 'Лендінг: релізи' },
  { type: 'note', id: 'n2', title: 'Зустріч 3 грудня', subtitle: 'Нотатки' }
]

export const DEPS: DepsReport = {
  checkedAt: T0 - 3 * DAY,
  outdated: [
    { name: 'react', current: '18.3.1', wanted: '18.3.1', latest: '19.2.0', kind: 'major' },
    {
      name: '@vitejs/plugin-react',
      current: '4.3.4',
      wanted: '4.7.0',
      latest: '5.0.2',
      kind: 'major'
    },
    { name: 'vite', current: '7.0.4', wanted: '7.1.3', latest: '7.1.3', kind: 'minor' },
    { name: 'zod', current: '4.0.1', wanted: '4.0.5', latest: '4.0.5', kind: 'patch' },
    { name: 'left-pad', current: null, wanted: '1.3.0', latest: '1.3.0', kind: 'other' }
  ],
  outdatedError: null,
  vulnerabilities: { critical: 1, high: 1, moderate: 1, low: 0, info: 0, total: 3 },
  auditError: null
}

export const DEPS_CLEAN: DepsReport = {
  ...DEPS,
  outdated: [],
  vulnerabilities: { critical: 0, high: 0, moderate: 0, low: 0, info: 0, total: 0 }
}

/** No lockfile: outdated answered, audit could not. */
export const DEPS_PARTIAL: DepsReport = {
  ...DEPS,
  vulnerabilities: null,
  auditError:
    'Немає package-lock.json: npm audit перевіряє лише проєкти з ним (його створює npm install).'
}
