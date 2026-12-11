/**
 * The filter row of a section on the phone — the same controls, labels, defaults and order as the section's page in
 * Vault. The model only describes them (section-filters draws them) and narrows the snapshot's records.
 */
import type { PhoneSection, SectionData } from '@shared/domain/phone'
import type { SectionView } from '../types'

/** What is chosen in a section: the search text and each control's value by its id (none — the control's default). */
export interface FilterState {
  search: string
  values: Readonly<Record<string, string | undefined>>
}

export const NO_FILTERS: FilterState = { search: '', values: {} }

/** One value to pick: a chip, a segment, an item of a list. */
export interface Choice {
  value: string
  label: string
  /** Records with this value under the other filters; 0 hides it unless it is the chosen one. */
  count?: number
  /** A CSS colour of a dot before the label: the legend of the same dots on the records (a tag, a platform, a stage). */
  dot?: string | null
}

export interface ChoiceGroup {
  heading?: string
  options: Choice[]
}

export type Control =
  /** `Segmented`: one option is always chosen (Шаблони / Прогони). */
  | { kind: 'segment'; id: string; label?: string; value: string; options: Choice[] }
  /** `FilterChips`: `allLabel` adds «Усі»; the chosen chip again turns it off. */
  | {
      kind: 'chips'
      id: string
      label?: string
      allLabel?: string
      tone?: 'accent' | 'neutral'
      value: string | undefined
      options: Choice[]
    }
  /**
   * A button with a list (Vault's `ValueFilter` / `TagFilter` / the order of bookmarks): values the person adds.
   * Without `allLabel` a value is always chosen (an order) and there is no reset.
   */
  | {
      kind: 'pick'
      id: string
      /** At rest and the first item: «Усі теки». */
      allLabel?: string
      /** The button when nothing is chosen and there is no «all» item («Мітка»). */
      placeholder?: string
      /** Name of ✕: «Скинути теку». */
      resetLabel?: string
      icon?: 'tag' | 'sort'
      /** The search inside a long list: «Знайти теку…». */
      find?: string
      value: string | undefined
      groups: ChoiceGroup[]
    }
  /** «Обране». */
  | { kind: 'favorite'; id: string; value: boolean }
  /** ← Грудень 2026 →, within the months the snapshot has (newest first). */
  | { kind: 'month'; id: string; value: string; months: string[] }

/** What the row of a section does: its controls in the desktop's order, the narrowed records, the search's name. */
export interface SectionFilter<S extends PhoneSection> {
  /** The placeholder of the page's search field in Vault; none — the page has no search. */
  search?(state: FilterState): string
  controls(data: SectionData<S>, state: FilterState): Control[]
  /** The records left under the state, in the snapshot's (the page's) order. */
  apply(data: SectionData<S>, state: FilterState): SectionData<S>
  /**
   * The built view of the narrowed records → what the screen shows (one tab of a section, the page's order, group
   * names of the month). Without it the groups stay as built.
   */
  shape?(view: SectionView, state: FilterState, data: SectionData<S>): SectionView
  /** A choice that changes others too (a new direction drops a situation it lacks); without it — just that value. */
  set?(data: SectionData<S>, state: FilterState, id: string, value: string | undefined): FilterState
  /** The section's totals follow the filter (a month), not the whole section. */
  ownSummary?: boolean
}
