/** The phone's sections grouped and drawn like Vault's menu: the same hubs, names and icons (app/navigation.ts). */
import type { LucideIcon } from 'lucide-react'
import { HUBS } from '@/app/navigation'
import type { PhoneSection } from '@shared/domain/phone'
import type { EntityType } from '@shared/entity-types'
import type { SectionView } from './types'

/** Where each phone section lives in Vault's menu. */
const PATH: Record<PhoneSection, string> = {
  checklists: '/checklists',
  templates: '/freelance/templates',
  clients: '/clients',
  income: '/finance/income',
  expenses: '/finance/expenses',
  debts: '/finance/debts',
  plans: '/finance/plans',
  ideas: '/ideas',
  notes: '/notes',
  claude: '/claude',
  libraries: '/libraries',
  problems: '/problems',
  bookmarks: '/bookmarks',
  english: '/english',
  questions: '/jobs/questions'
}

const ICON = new Map<string, LucideIcon>(HUBS.flatMap((h) => h.items.map((i) => [i.path, i.icon])))

export const sectionIcon = (id: PhoneSection): LucideIcon | undefined => ICON.get(PATH[id])

/** A record link inside a text (`vault:idea/…`) → the section that shows that record and its key there. */
const LINKED: Partial<Record<EntityType, { section: PhoneSection; key: (id: string) => string }>> =
  {
    idea: { section: 'ideas', key: (id) => id },
    note: { section: 'notes', key: (id) => id },
    claude: { section: 'claude', key: (id) => id },
    library: { section: 'libraries', key: (id) => id },
    problem: { section: 'problems', key: (id) => id },
    bookmark: { section: 'bookmarks', key: (id) => id },
    word: { section: 'english', key: (id) => id },
    question: { section: 'questions', key: (id) => id },
    checklist: { section: 'checklists', key: (id) => id },
    template: { section: 'templates', key: (id) => id },
    client: { section: 'clients', key: (id) => `c-${id}` },
    project: { section: 'clients', key: (id) => `p-${id}` },
    debt: { section: 'debts', key: (id) => id },
    finplan: { section: 'plans', key: (id) => id }
  }

/** Where a record link opens on the phone; null — a record the phone never shows. */
export function linkedRecord(
  type: EntityType,
  id: string
): { section: PhoneSection; key: string } | null {
  const to = LINKED[type]
  return to ? { section: to.section, key: to.key(id) } : null
}

export interface NavGroup {
  id: string
  title: string
  icon: LucideIcon
  sections: SectionView[]
}

/** The sections of the snapshot under their menu hubs, in the menu's order; a hub without any is left out. */
export function navGroups(sections: SectionView[]): NavGroup[] {
  const byPath = new Map(sections.map((s) => [PATH[s.id], s]))
  return HUBS.map((h) => ({
    id: h.id,
    title: h.title,
    icon: h.icon,
    sections: h.items.flatMap((i) => byPath.get(i.path) ?? [])
  })).filter((g) => g.sections.length)
}
