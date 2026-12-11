import { useMemo, useState, type ReactElement } from 'react'
import type { PhoneController, ReadyState } from '../../lib/controller'
import { useRoute } from '../../lib/route'
import { clearSectionFilters } from '../../lib/section-filters'
import { TagColorsContext } from '../../lib/tag-colors'
import { findEntry, sectionViews, tagColors } from '../../model/sections'
import { HomeScreen } from '../home-screen'
import { FilteredSection } from '../filtered-section'
import { RecordScreen } from '../record-screen'

/** The screens of a paired phone, by address. */
export function PairedScreens({
  state,
  controller
}: {
  state: ReadyState
  controller: PhoneController
}): ReactElement {
  const route = useRoute()
  const [query, setQuery] = useState('')
  const sections = useMemo(
    () => (state.snapshot ? sectionViews(state.snapshot) : []),
    [state.snapshot]
  )
  const colors = useMemo(() => tagColors(state.snapshot), [state.snapshot])
  const section = route.page === 'home' ? undefined : sections.find((s) => s.id === route.section)
  const entry = section && route.page === 'record' ? findEntry(section, route.key) : null
  return (
    <TagColorsContext value={colors}>
      {/* A record or a section that is gone after an update: the nearest screen that still exists. */}
      {section && entry ? (
        <RecordScreen section={section} entry={entry} />
      ) : section && state.snapshot ? (
        <FilteredSection section={section} sections={state.snapshot.sections} />
      ) : (
        <HomeScreen
          state={state}
          sections={sections}
          query={query}
          onQuery={setQuery}
          onRefresh={() => void controller.refresh()}
          onDisconnect={() => {
            window.location.hash = '#/'
            clearSectionFilters()
            void controller.disconnect()
          }}
        />
      )}
    </TagColorsContext>
  )
}
