import type { ReactElement } from 'react'
import { CloudDownload, SearchX, Search } from 'lucide-react'
import { InputGroup, InputGroupAddon, InputGroupInput } from '@/components/ui/input-group'
import type { ReadyState } from '../../lib/controller'
import { searchRows } from '../../model/sections'
import type { SectionView } from '../../model/types'
import { DisconnectCard } from '../disconnect-card'
import { EmptyView } from '../empty-view'
import { EntryList } from '../entry-list'
import { HomeHero } from '../home-hero'
import { PaperPanel } from '../paper-panel'
import { SectionNav } from '../section-nav'

/** The lime card with the copy's date, then search over every section and the sections as Vault's menu has them. */
export function HomeScreen({
  state,
  sections,
  query,
  onQuery,
  onRefresh,
  onDisconnect
}: {
  state: ReadyState
  sections: SectionView[]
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
        <DisconnectCard onDisconnect={onDisconnect} />
      </PaperPanel>
    </>
  )
}
