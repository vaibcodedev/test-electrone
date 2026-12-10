import { useMemo, useState, type ReactElement } from 'react'
import type { PhoneController, ReadyState } from '../../lib/controller'
import { useRoute } from '../../lib/route'
import { findEntry, sectionViews } from '../../model/sections'
import { HomeScreen } from '../home-screen'
import { RecordScreen } from '../record-screen'
import { SectionScreen } from '../section-screen'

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
  const section = route.page === 'home' ? undefined : sections.find((s) => s.id === route.section)
  if (section && route.page === 'record') {
    const entry = findEntry(section, route.key)
    if (entry) return <RecordScreen section={section.id} entry={entry} />
  }
  // A record or a section that is gone after an update: the nearest screen that still exists.
  if (section) return <SectionScreen section={section} />
  return (
    <HomeScreen
      state={state}
      sections={sections}
      query={query}
      onQuery={setQuery}
      onRefresh={() => void controller.refresh()}
      onDisconnect={() => {
        window.location.hash = '#/'
        void controller.disconnect()
      }}
    />
  )
}
