/**
 * The filter row of each section, as its page in Vault has it, and what the section screen shows under it. Фінплани
 * have no filters in Vault and none here.
 */
import type { PhoneSection, SectionData, SnapshotSections } from '@shared/domain/phone'
import { NOT_RECORDS, sectionView } from '../sections'
import type { SectionView } from '../types'
import { bookmarksFilter, englishFilter, questionsFilter } from './knowledge'
import { clientsFilter, debtsFilter } from './money'
import { portfolioFilter, proposalsFilter, redflagsFilter } from './freelance'
import { boardsFilter, jobsFilter, problemsFilter } from './more'
import { expensesFilter, incomeFilter } from './month'
import {
  checklistsFilter,
  claudeFilter,
  ideasFilter,
  librariesFilter,
  notesFilter
} from './records'
import { templatesFilter } from './templates'
import type { Control, FilterState, SectionFilter } from './types'

export { NO_FILTERS, type Choice, type ChoiceGroup, type Control, type FilterState } from './types'
export { ON as FAVORITE_ON } from './helpers'

const FILTERS: { [S in PhoneSection]?: SectionFilter<S> } = {
  boards: boardsFilter,
  checklists: checklistsFilter,
  templates: templatesFilter,
  clients: clientsFilter,
  proposals: proposalsFilter,
  portfolio: portfolioFilter,
  redflags: redflagsFilter,
  jobs: jobsFilter,
  income: incomeFilter,
  expenses: expensesFilter,
  debts: debtsFilter,
  ideas: ideasFilter,
  notes: notesFilter,
  claude: claudeFilter,
  libraries: librariesFilter,
  problems: problemsFilter,
  bookmarks: bookmarksFilter,
  english: englishFilter,
  questions: questionsFilter
}

const filterOf = <S extends PhoneSection>(id: S): SectionFilter<S> | undefined =>
  FILTERS[id] as SectionFilter<S> | undefined

/** Controls that choose what is shown (a tab, a month, an order), not narrow it: a reset keeps them. */
const VIEW_CONTROLS = new Set(['tab', 'month', 'sort'])

export interface FilteredSection {
  /** The section as the screen shows it under the filters. */
  view: SectionView
  controls: Control[]
  /** The placeholder of the search field; none — no search on this page. */
  search?: string
  /** A filter besides the search narrows the list (the hint of «Нічого не знайдено» says «Скиньте фільтри»). */
  filtered: boolean
}

/** Month totals, limits and balances are not records: they don't count. */
const counted = (view: SectionView): number =>
  view.groups.filter((g) => !NOT_RECORDS.has(g.id)).reduce((n, g) => n + g.entries.length, 0)

/** `full` — the whole section (its totals and warning stay); null — the section has no filters. */
export function filterSection<S extends PhoneSection>(
  id: S,
  full: SectionView,
  sections: SnapshotSections,
  state: FilterState
): FilteredSection | null {
  const filter = filterOf(id)
  const data = sections[id] as SectionData<S> | undefined
  if (!filter || !data) return null
  const narrowed = filter.apply(data, state)
  const built = sectionView(id, { [id]: narrowed } as SnapshotSections) ?? { ...full, groups: [] }
  const shaped = filter.shape ? filter.shape(built, state, narrowed) : built
  const groups = shaped.groups.filter((g) => g.entries.length)
  const view: SectionView = {
    ...shaped,
    groups,
    summary: filter.ownSummary ? shaped.summary : full.summary,
    notice: full.notice
  }
  return {
    view: { ...view, count: counted(view) },
    controls: filter.controls(data, state),
    search: filter.search?.(state),
    filtered: Object.entries(state.values).some(
      ([k, v]) => v !== undefined && !VIEW_CONTROLS.has(k)
    )
  }
}

/** The state after a control is set (some choices change others too). */
export function setFilter<S extends PhoneSection>(
  id: S,
  sections: SnapshotSections,
  state: FilterState,
  control: string,
  value: string | undefined
): FilterState {
  const filter = filterOf(id)
  const data = sections[id] as SectionData<S> | undefined
  if (filter?.set && data) return filter.set(data, state, control, value)
  return { ...state, values: { ...state.values, [control]: value } }
}

/** «Скинути фільтри»: the search and every filter go; the tab, the month and the order stay. */
export const resetFilters = (state: FilterState): FilterState => ({
  search: '',
  values: Object.fromEntries(Object.entries(state.values).filter(([k]) => VIEW_CONTROLS.has(k)))
})
