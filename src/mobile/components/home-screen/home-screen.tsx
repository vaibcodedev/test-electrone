import type { ReactElement } from 'react'
import { CloudDownload, SearchX, Search } from 'lucide-react'
import { InputGroup, InputGroupAddon, InputGroupInput } from '@/components/ui/input-group'
import type { OutboxEntry } from '@shared/domain/phone'
import type { ReadyState } from '../../lib/controller'
import type { OutboxView } from '../../lib/outbox-controller'
import { searchRows } from '../../model/sections'
import type { SectionView } from '../../model/types'
import type { ComputerTimer } from '@shared/domain/phone'
import { ComputerTimerNote } from '../computer-timer-note'
import { DisconnectCard } from '../disconnect-card'
import { EmptyView } from '../empty-view'
import { EntryList } from '../entry-list'
import { HomeHero } from '../home-hero'
import { LostEntries } from '../lost-entries'
import { OutboxNotice } from '../outbox-notice'
import { PaperPanel } from '../paper-panel'
import { SectionNav } from '../section-nav'

const NONE: OutboxEntry[] = []

/** The lime card with the copy's date, then search over every section and the sections as Vault's menu has them. */
export function HomeScreen({
  state,
  computerTimer = null,
  sections,
  outbox,
  waiting = 0,
  lost = NONE,
  onForgetLost,
  query,
  onQuery,
  onRefresh,
  onDisconnect
}: {
  state: Pick<ReadyState, 'snapshot' | 'syncing' | 'error'>
  /** The timer running on the computer (the snapshot's), with its record on the phone. */
  computerTimer?: { timer: ComputerTimer; href: string } | null
  sections: SectionView[]
  outbox?: Pick<OutboxView, 'problem' | 'notice'>
  /** Added here and not applied by Vault yet. */
  waiting?: number
  /** Kept by another version of the app and not taken by this one: shown to be copied. */
  lost?: OutboxEntry[]
  onForgetLost?: () => void
  query: string
  onQuery: (query: string) => void
  onRefresh: () => void
  onDisconnect: () => void
}): ReactElement {
  const found = query.trim() ? searchRows(sections, query) : null
  const records = sections.reduce((n, s) => n + s.count, 0)
  return (
    <>
      <div className="safe-top" />
      <HomeHero
        createdAt={state.snapshot?.createdAt ?? null}
        records={records}
        sections={sections.length}
        syncing={state.syncing}
        onRefresh={onRefresh}
      />
      <PaperPanel className="mt-2">
        {state.error && (
          <p role="status" className="rounded-2xl bg-warn/12 px-4 py-3 text-body text-warn">
            {state.error}
          </p>
        )}
        {outbox && <OutboxNotice view={outbox} />}
        {computerTimer && state.snapshot && (
          <ComputerTimerNote
            timer={computerTimer.timer}
            asOf={state.snapshot.createdAt}
            href={computerTimer.href}
          />
        )}
        {onForgetLost && <LostEntries entries={lost} paired onForget={onForgetLost} />}
        {waiting > 0 && (
          <p role="status" className="text-body text-muted-foreground">
            Чекають на Vault: {waiting}. Вони підуть, щойно Vault на комп’ютері забере їх зі
            сховища.
          </p>
        )}
        {!state.snapshot && (
          <EmptyView
            icon={CloudDownload}
            title={state.syncing ? 'Завантажую дані…' : 'Даних поки немає'}
            hint={
              state.syncing
                ? undefined
                : 'На комп’ютері відкрийте Налаштування › Телефон і натисніть «Опублікувати зараз».'
            }
          />
        )}
        {state.snapshot && (
          <>
            <InputGroup className="h-11">
              <InputGroupAddon>
                <Search aria-hidden />
              </InputGroupAddon>
              <InputGroupInput
                type="search"
                aria-label="Пошук у всіх розділах"
                placeholder="Пошук у всіх розділах"
                enterKeyHint="search"
                value={query}
                onChange={(e) => onQuery(e.target.value)}
              />
            </InputGroup>
            {found === null && <SectionNav sections={sections} />}
            {found?.length === 0 && (
              <EmptyView
                icon={SearchX}
                title="Нічого не знайдено"
                hint={`За запитом «${query.trim()}» нічого немає.`}
              />
            )}
            {found && found.length > 0 && <EntryList rows={found} />}
          </>
        )}
        <DisconnectCard onDisconnect={onDisconnect} waiting={waiting} />
      </PaperPanel>
    </>
  )
}
