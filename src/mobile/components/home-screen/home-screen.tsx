import type { ReactElement } from 'react'
import { ChevronRight, RefreshCw, Search } from 'lucide-react'
import { fmtDateTime } from '@/lib/format/format'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Item, ItemContent, ItemTitle } from '@/components/ui/item'
import { Spinner } from '@/components/ui/spinner'
import type { ReadyState } from '../../lib/controller'
import { sectionHref } from '../../lib/route'
import { searchRows } from '../../model/sections'
import type { SectionView } from '../../model/types'
import { DisconnectCard } from '../disconnect-card'
import { EntryList } from '../entry-list'

const sectionList = (sections: SectionView[]): ReactElement => (
  <nav aria-label="Розділи" className="flex flex-col gap-1.5">
    {sections.map((s) => (
      <Item key={s.id} asChild variant="muted" size="sm">
        <a href={sectionHref(s.id)}>
          <ItemContent>
            <ItemTitle className="text-lead">{s.label}</ItemTitle>
          </ItemContent>
          {s.count > 0 && <span className="text-muted-foreground">{s.count}</span>}
          <ChevronRight aria-hidden className="size-4 text-muted-foreground" />
        </a>
      </Item>
    ))}
  </nav>
)

const nothingYet = (state: ReadyState): string =>
  state.syncing
    ? 'Завантажую дані…'
    : 'Vault ще нічого не опублікував. На комп’ютері відкрийте Налаштування › Телефон і натисніть «Опублікувати зараз».'

/** «Дані станом на …», search over every section, the sections, disconnect. */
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
  return (
    <>
      <header className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 flex-col gap-1">
          <h1 className="font-display text-title">Vault</h1>
          {state.snapshot && (
            <p className="text-caption text-muted-foreground">
              Дані станом на {fmtDateTime(state.snapshot.createdAt)}
            </p>
          )}
        </div>
        <Button variant="soft" size="lg" disabled={state.syncing} onClick={onRefresh}>
          {state.syncing ? <Spinner /> : <RefreshCw />}
          Оновити
        </Button>
      </header>
      {state.error && (
        <p role="status" className="text-warn">
          {state.error}
        </p>
      )}
      {!state.snapshot && <p className="text-muted-foreground">{nothingYet(state)}</p>}
      {state.snapshot && (
        <>
          <div className="relative">
            <Search
              aria-hidden
              className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
            />
            <Input
              type="search"
              aria-label="Пошук у всіх розділах"
              placeholder="Пошук у всіх розділах"
              enterKeyHint="search"
              className="h-11 pl-9"
              value={query}
              onChange={(e) => onQuery(e.target.value)}
            />
          </div>
          {found === null && sectionList(sections)}
          {found?.length === 0 && <p className="text-muted-foreground">Нічого не знайдено.</p>}
          {found && found.length > 0 && <EntryList rows={found} />}
        </>
      )}
      <DisconnectCard onDisconnect={onDisconnect} />
    </>
  )
}
