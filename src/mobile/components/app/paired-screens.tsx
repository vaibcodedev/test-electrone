import { useMemo, useState, useSyncExternalStore, type ReactElement } from 'react'
import type { PhoneSection } from '@shared/domain/phone'
import { AddContext, type AddActions } from '../../lib/add-context'
import type { PhoneController, ReadyState } from '../../lib/controller'
import { recordHref, useRoute } from '../../lib/route'
import { clearSectionFilters } from '../../lib/section-filters'
import { TagColorsContext } from '../../lib/tag-colors'
import { withCardTicks, withPhoneMoves } from '../../model/boards'
import { markEdited, withPhoneEdits } from '../../model/edits'
import { PENDING_KEY, pendingItems, waitingCount, withPhoneTicks } from '../../model/pending'
import { withPendingMoney } from '../../model/pending-money'
import { recordActions } from '../../model/record-actions'
import { withPhoneMarks } from '../../model/regular-marks'
import { findEntry, sectionViews, tagColors } from '../../model/sections'
import { computerTimerKey, timerTarget } from '../../model/timer'
import { ComputerTimerNote } from '../computer-timer-note'
import { AddScreen } from '../add-screen'
import { HomeScreen } from '../home-screen'
import { FilteredSection } from '../filtered-section'
import { RecordActions } from '../record-actions'
import { RecordScreen } from '../record-screen'
import { TimerBar } from '../timer-bar'
import { TimerControl } from '../timer-control'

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
  // Ticks, marks, money, changes and moved cards made here show at once, before Vault sends them back. Money goes first: it reads
  // the marks as Vault sent them («Отримано» already there on the computer adds nothing).
  const snapshot = useMemo(
    () =>
      state.snapshot
        ? withCardTicks(
            withPhoneMoves(
              withPhoneEdits(
                withPhoneMarks(
                  withPendingMoney(withPhoneTicks(state.snapshot, outbox), outbox),
                  outbox
                ),
                outbox
              ),
              outbox
            ),
            outbox
          )
        : null,
    [state.snapshot, outbox]
  )
  const sections = useMemo(
    () => (snapshot ? markEdited(sectionViews(snapshot), outbox) : []),
    [snapshot, outbox]
  )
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

  // The computer's timer as the snapshot saw it, and where its record is on the phone.
  const computer = snapshot?.timer ?? null
  const computerAt = computer ? computerTimerKey(computer) : null
  const timer = section && key && snapshot ? timerTarget(section.id, key, snapshot) : null

  const screen = (): ReactElement => {
    if (route.page === 'add' && snapshot)
      return (
        <AddScreen
          section={route.section}
          op={route.op}
          target={route.target}
          snapshot={snapshot}
          outbox={outbox}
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
          {computer && computerAt?.section === section.id && computerAt.key === key ? (
            // Running on the computer: read only; a second timer here would count the same time twice.
            <ComputerTimerNote timer={computer} asOf={snapshot?.createdAt ?? 0} />
          ) : (
            timer &&
            add.can(section.id) && (
              <TimerControl
                target={timer}
                timer={state.timer}
                onStart={() => void controller.startTimer(timer)}
                onStop={() => void controller.stopTimer()}
                onDiscard={() => void controller.discardTimer()}
              />
            )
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
        computerTimer={
          computer && computerAt
            ? { timer: computer, href: recordHref(computerAt.section, computerAt.key) }
            : null
        }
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
      <AddContext value={add}>
        {screen()}
        {/* Not over a form: its submit bar sits at the same place and the timer would cover it. */}
        {state.timer && route.page !== 'add' && (
          <>
            {/* Room under the content: the pinned bar must not cover the last row. */}
            <div aria-hidden className="h-28" />
            <TimerBar
              timer={state.timer}
              onStop={() => void controller.stopTimer()}
              onDiscard={() => void controller.discardTimer()}
            />
          </>
        )}
      </AddContext>
    </TagColorsContext>
  )
}
