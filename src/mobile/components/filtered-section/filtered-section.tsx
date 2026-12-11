import { useDeferredValue, useMemo, type ComponentProps, type ReactElement } from 'react'
import type { SnapshotSections } from '@shared/domain/phone'
import { useSectionFilters } from '../../lib/section-filters'
import { filterSection, resetFilters, setFilter } from '../../model/filters'
import type { SectionView } from '../../model/types'
import { MonthSwitch } from '../month-switch'
import { NoResultsView } from '../no-results-view'
import { SectionFilters } from '../section-filters'
import { SectionScreen } from '../section-screen'

/**
 * A section with its page's filter row: the choices live in the app's memory (lib/section-filters), so a record
 * opened from the list and «back» find it as it was left. Фінплани have no filters — the plain section.
 */
export function FilteredSection({
  section,
  sections,
  ...screen
}: {
  /** The whole section (its totals). */
  section: SectionView
  sections: SnapshotSections
} & Omit<
  ComponentProps<typeof SectionScreen>,
  'section' | 'period' | 'filters' | 'empty'
>): ReactElement {
  const [state, setState] = useSectionFilters(section.id)
  // Typing stays quick on a big section: the list follows a moment later.
  const shown = useDeferredValue(state)
  const result = useMemo(
    () => filterSection(section.id, section, sections, shown),
    [section, sections, shown]
  )
  if (!result) return <SectionScreen {...screen} section={section} />
  // Nothing in the section at all: nothing to filter or search (FilterBar `emptyBase`); a month still switches.
  const bare = section.count === 0 && !result.filtered && !state.search
  const month = result.controls.find((c) => c.kind === 'month')
  const set = (id: string, value: string | undefined): void =>
    setState(setFilter(section.id, sections, state, id, value))
  return (
    <SectionScreen
      {...screen}
      section={result.view}
      period={
        month && (
          <MonthSwitch
            value={month.value}
            months={month.months}
            onChange={(m) => set(month.id, m)}
          />
        )
      }
      filters={
        !bare &&
        (result.search !== undefined || result.controls.some((c) => c.kind !== 'month')) && (
          <SectionFilters
            controls={result.controls}
            search={state.search}
            placeholder={result.search}
            onSet={set}
            onSearch={(search) => setState({ ...state, search })}
          />
        )
      }
      empty={
        (result.filtered || !!shown.search.trim()) && (
          <NoResultsView
            search={shown.search}
            filtered={result.filtered}
            onReset={() => setState(resetFilters(state))}
          />
        )
      }
    />
  )
}
