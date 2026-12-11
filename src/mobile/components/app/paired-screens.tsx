import { useMemo, useState, useSyncExternalStore, type ReactElement } from 'react'
import type { PhoneSection } from '@shared/domain/phone'
import { AddContext, type AddActions } from '../../lib/add-context'
import type { PhoneController, ReadyState } from '../../lib/controller'
import { useRoute } from '../../lib/route'
import { clearSectionFilters } from '../../lib/section-filters'
import { TagColorsContext } from '../../lib/tag-colors'
import { PENDING_KEY, pendingItems, waitingCount, withPhoneTicks } from '../../model/pending'
import { recordActions } from '../../model/record-actions'
import { findEntry, sectionViews, tagColors } from '../../model/sections'
import { AddScreen } from '../add-screen'
import { HomeScreen } from '../home-screen'
import { FilteredSection } from '../filtered-section'
import { RecordActions } from '../record-actions'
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
  const outbox = useSyncExternalStore(state.outbox.subscribe, state.outbox.getView)
  // Ticks made here show at once, before Vault sends them back.
  const snapshot = useMemo(
    () => (state.snapshot ? withPhoneTicks(state.snapshot, outbox) : null),
    [state.snapshot, outbox]
  )
  const sections = useMemo(() => (snapshot ? sectionViews(snapshot) : []), [snapshot])
  const colors = useMemo(() => tagColors(snapshot), [snapshot])
  const add = useMemo<AddActions>(
    () => ({
      can: (s: PhoneSection) => !!snapshot?.inbox?.sections.includes(s),
      tick: (target, item, done) => void controller.tick(target, item, done),
      dismiss: (id) => void state.outbox.dismiss(id)
    }),
    [snapshot, controller, state.outbox]
  )
  const section =
    route.page === 'home' || route.page === 'add'
      ? undefined
      : sections.find((s) => s.id === route.section)
  const pending = section && snapshot ? pendingItems(section.id, snapshot, outbox) : []
  const key = route.page === 'record' ? route.key : null
  // A run started here opens from its card like any run; once Vault's run is on screen, the same address shows it.
  const started = key?.startsWith(PENDING_KEY) ? outbox.runs[key.slice(PENDING_KEY.length)] : null
  const entry =
    section && key
      ? key.startsWith(PENDING_KEY)
        ? (pending.find((p) => p.run?.key === key)?.run ??
          (started ? findEntry(section, started.run) : null))
        : findEntry(section, key)
      : null

  const screen = (): ReactElement => {
    if (route.page === 'add' && snapshot)
      return (
        <AddScreen
          section={route.section}
          op={route.op}
          target={route.target}
          snapshot={snapshot}
          onSubmit={async (op) => void (await controller.add(op))}
        />
      )
    // A record or a section that is gone after an update: the nearest screen that still exists.
    if (section && entry && key)
      return (
        <RecordScreen section={section} entry={entry}>
          {snapshot && add.can(section.id) && (
            <RecordActions actions={recordActions(section.id, key, snapshot)} />
          )}
        </RecordScreen>
      )
    if (section && snapshot)
      return (
        <FilteredSection
          section={section}
          sections={snapshot.sections}
          pending={pending}
          canAdd={add.can(section.id)}
          outbox={outbox}
        />
      )
    return (
      <HomeScreen
        state={state}
        sections={sections}
        outbox={outbox}
        waiting={waitingCount(outbox)}
        lost={state.lost}
        onForgetLost={() => void controller.forgetLost()}
        query={query}
        onQuery={setQuery}
        onRefresh={() => void controller.refresh()}
        onDisconnect={() => {
          window.location.hash = '#/'
          clearSectionFilters()
          void controller.disconnect()
        }}
      />
    )
  }

  return (
    <TagColorsContext value={colors}>
      <AddContext value={add}>{screen()}</AddContext>
    </TagColorsContext>
  )
}
