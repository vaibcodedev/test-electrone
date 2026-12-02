import { useState } from 'react'
import { Plus } from 'lucide-react'
import { useApi, useApiMutation, useInfiniteApi, useInPlaceApi } from '@/api/query'
import { RecordLoadError } from '@/components/common/feedback/record-load-error'
import { useDebounced } from '@/hooks/ui/use-debounced'
import { VirtualGrid } from '@/components/common/data/virtual-list'
import { EmptyState } from '@/components/common/feedback/empty-state'
import { FilterBar } from '@/components/common/data/filter-bar'
import { FilterChips } from '@/components/common/data/filter-chips'
import { NoResults } from '@/components/common/feedback/no-results'
import { SearchInput } from '@/components/common/data/search-input'
import { capitalize } from '@/lib/format/format'
import { clickableProps } from '@/lib/platform/clickable'
import { thumbUrl } from '@/lib/platform/files'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent } from '@/components/ui/card'
import { Page, PageBody, PageHeader } from '@/components/layouts/page'
import { MasterDetail } from '@/components/layouts/master-detail'
import { useOpenParam } from '@/components/common/record/use-open-param'
import { FavoriteMark } from '@/components/common/record/favorite-mark'
import { bindMenu } from '@/components/common/record-menu'
import { RecordMenuTile } from '@/components/common/record-menu'
import { caseMenu } from '../model/case-menu'
import { CoverlessPreview } from '../components/portfolio/coverless-preview'
import { CaseDetail } from '../components/portfolio/case-detail'

export function PortfolioPage(): React.ReactElement {
  const [open, setOpen] = useOpenParam()
  const [search, setSearch] = useState('')
  const [niche, setNiche] = useState<string | undefined>()
  // Niche chips come from a capped sample; the grid itself is paged on the server and virtualized.
  const { data: sample = [] } = useApi('cases', 'list', { limit: 500 })
  const q = useDebounced(search.trim())
  const list = useInfiniteApi('cases', 'list', { search: q || undefined, niche })
  const create = useApiMutation('cases', 'create', { onSuccess: (c) => setOpen(c.id) })
  const openRecord = useInPlaceApi('cases', 'get', open ?? '', { enabled: !!open })
  const current = openRecord.data
  const niches = [...new Set(sample.map((c) => c.niche).filter(Boolean))]
  const add = (): void => create.mutate({ title: 'Новий кейс' })
  const filterHint = [
    search.trim() && `За запитом «${search.trim()}»`,
    niche && `з типом «${niche}»`
  ]
    .filter(Boolean)
    .join(' ')

  return (
    <Page>
      <PageHeader
        title="Портфоліо"
        subtitle="Кейси: завдання, що зроблено, результат, скриншоти й англійський текст для профілю та відгуків."
        actions={
          <Button variant="lime" onClick={add}>
            <Plus /> Кейс
          </Button>
        }
      >
        {/* Nothing to filter or search on an empty base: the row comes with the first case. */}
        {(sample.length > 0 || search || niche) && (
          <FilterBar
            chips={
              niches.length > 0 && (
                <FilterChips
                  allLabel="Усі"
                  value={niche}
                  onChange={setNiche}
                  options={niches.map((n) => ({ value: n, label: n }))}
                />
              )
            }
            trailing={
              <SearchInput value={search} onChange={setSearch} placeholder="Шукати в кейсах" />
            }
          />
        )}
      </PageHeader>
      <PageBody className="flex min-h-0 flex-col">
        <MasterDetail
          list={
            <VirtualGrid
              className="pr-1"
              activeKey={open}
              items={list.items}
              loading={list.isLoading}
              getKey={(c) => c.id}
              minColumnWidth={220}
              rowHeight={230}
              hasMore={list.hasMore}
              loadingMore={list.loadingMore}
              onLoadMore={list.loadMore}
              empty={
                !list.isLoading &&
                (search.trim() || niche ? (
                  <NoResults
                    hint={`${capitalize(filterHint)} кейсів немає.`}
                    onReset={() => {
                      setSearch('')
                      setNiche(undefined)
                    }}
                  />
                ) : (
                  <EmptyState
                    illustration="travel"
                    title="Кейсів поки немає"
                    hint="Додайте завершений проєкт — знадобиться для відгуків і профілю."
                    cta={{ label: 'Додати кейс', icon: Plus, onClick: add }}
                  />
                ))
              }
              renderItem={(c) => (
                // «⋯» on the niche line at the bottom: the cover and the title stay uncovered.
                <RecordMenuTile
                  menu={bindMenu(caseMenu, c, { onOpen: () => setOpen(c.id) })}
                  buttonClassName="absolute right-3 bottom-3"
                >
                  <Card
                    {...clickableProps(() => setOpen(c.id))}
                    className={cn(
                      // Same tile language as Галерея: a surface frame, so a dark cover never melts into the page.
                      // rounded-2xl (24) = the cover's 18 + the 6px frame (concentric corners, as in Галерея).
                      'tile h-full gap-0 overflow-hidden rounded-2xl bg-surface p-1.5 outline-2 -outline-offset-2 outline-foreground/0',
                      c.id === open && 'outline-foreground/40'
                    )}
                  >
                    <div className="aspect-16/10 overflow-hidden rounded-xl bg-card ring-1 ring-foreground/8 ring-inset">
                      {c.coverPath ? (
                        <img
                          src={thumbUrl(c.coverPath)}
                          alt=""
                          decoding="async"
                          className="size-full object-cover object-top"
                        />
                      ) : (
                        // No screenshot: the case's own words instead of an empty frame on every tile.
                        <CoverlessPreview c={c} />
                      )}
                    </div>
                    <CardContent className="flex flex-1 flex-col gap-1.5 px-2.5 pt-3 pb-1.5">
                      <div className="flex min-w-0 items-center gap-1.5">
                        <span className="truncate text-body font-semibold">{c.title}</span>
                        <FavoriteMark entity={{ type: 'case', id: c.id }} />
                      </div>
                      {/* Reserved line: cards stay the same height with or without niche/stack. */}
                      <div className="flex h-6 min-w-0 items-center gap-1.5 pr-7">
                        {c.niche && (
                          // The stack gives way first: shrinking together left the type as «тип…».
                          <Badge
                            variant="soft"
                            truncate
                            className={cn('shrink-0', c.stack && 'max-w-3/5')}
                            title={`Тип завдання: ${c.niche}`}
                          >
                            {c.niche}
                          </Badge>
                        )}
                        {c.stack && (
                          <span className="min-w-0 truncate text-meta text-muted-foreground">
                            {c.stack}
                          </span>
                        )}
                      </div>
                    </CardContent>
                  </Card>
                </RecordMenuTile>
              )}
            />
          }
          detail={
            openRecord.failed ? (
              <RecordLoadError pane onRetry={openRecord.retry} onClose={() => setOpen(null)} />
            ) : current && current.id === open ? (
              <CaseDetail key={current.id} c={current} onClose={() => setOpen(null)} />
            ) : null
          }
        />
      </PageBody>
    </Page>
  )
}
