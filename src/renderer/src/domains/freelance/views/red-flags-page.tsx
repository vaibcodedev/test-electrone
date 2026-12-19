import { useMemo, useCallback, useState, type ReactElement } from 'react'
import { api } from '@/api/client'
import { useApiMutation, useInfiniteApi, useInPlaceApi, type ItemOf } from '@/api/query'
import { RecordLoadError } from '@/components/common/feedback/record-load-error'
import { useDebounced } from '@/hooks/ui/use-debounced'
import { VirtualList } from '@/components/common/data/virtual-list'
import { mdPreview } from '@/lib/format/format'
import { ItemDescription } from '@/components/ui/item'
import { EmptyState } from '@/components/common/feedback/empty-state'
import { FilterBar } from '@/components/common/data/filter-bar'
import { NoResults } from '@/components/common/feedback/no-results'
import { SearchInput } from '@/components/common/data/search-input'
import { ListItem } from '@/components/common/data/list-item'
import { MissingText } from '@/components/common/feedback/missing-text'
import { Page, PageBody, PageHeader } from '@/components/layouts/page'
import { MasterDetail } from '@/components/layouts/master-detail'
import { useOpenParam } from '@/components/common/record/use-open-param'
import { CopyJsonButton } from '@/components/common/actions/copy-json-button'
import { ImportButton } from '@/components/common/data/import-dialog'
import { QuickCreate } from '@/components/common/record/quick-create'
import { FavoriteMark } from '@/components/common/record/favorite-mark'
import { bindMenu } from '@/components/common/record-menu'
import { FLAG_ROWS } from '../model/skeleton'
import { NO_SIGNS } from '../model/constants'
import { redFlagMenu } from '../model/red-flag-menu'
import { redFlagJson } from '../model/red-flag-json'
import { SeverityBadge } from '../components/red-flags/severity-badge'
import { RedFlagDetail } from '../components/red-flags/red-flag-detail'

export function RedFlagsPage(): ReactElement {
  const [open, setOpen] = useOpenParam()
  const [search, setSearch] = useState('')
  const q = useDebounced(search.trim())
  const list = useInfiniteApi('redflags', 'list', { search: q || undefined })
  // Created from a typed title only (saveModel 'auto'): no empty «Новий прапорець» in the list.
  const { mutateAsync: create, isPending: creating } = useApiMutation('redflags', 'create', {
    openInEdit: false
  })
  const openRecord = useInPlaceApi('redflags', 'get', open ?? '', { enabled: !!open })
  const current = openRecord.data
  // Kept between renders: opening another record draws again only the two rows whose `active` changed.
  const renderItem = useCallback(
    (f: ItemOf<'redflags', 'list'>, active: boolean): ReactElement => (
      <ListItem
        active={active}
        onClick={() => setOpen(f.id)}
        menu={bindMenu(redFlagMenu, f, { onOpen: () => setOpen(f.id) })}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="flex min-w-0 items-start gap-1.5">
              <div className="line-clamp-2 min-w-0 text-body font-medium">{f.title}</div>
              <FavoriteMark
                entity={{ type: 'redflag', id: f.id }}
                onInk={active}
                className="mt-0.5"
              />
            </div>
            {f.signs ? (
              <ItemDescription className="mt-1 line-clamp-2 text-caption">
                {mdPreview(f.signs)}
              </ItemDescription>
            ) : (
              <div className="mt-1 text-caption">
                <MissingText onInk={active}>{NO_SIGNS}</MissingText>
              </div>
            )}
          </div>
          <SeverityBadge severity={f.severity} active={active} />
        </div>
      </ListItem>
    ),
    [setOpen]
  )

  // The header keeps its elements between renders: switching the open record (?open=) does not draw it again.
  const actions = useMemo(
    () => (
      <>
        <CopyJsonButton
          what="Червоні прапорці"
          disabled={!list.items.length}
          // The whole found list, fetched on click — not just the pages loaded so far.
          getData={async () =>
            (await api.redflags.list({ search: q || undefined })).map(redFlagJson)
          }
        />
        <ImportButton kind="redflag" onImported={(id) => id && setOpen(id)} />
      </>
    ),
    [list.items.length, q, setOpen]
  )
  const toolbar = useMemo(
    () => (
      <FilterBar
        add={
          <QuickCreate
            label="Новий прапорець"
            placeholder="Новий прапорець: назва й Enter"
            pending={creating}
            create={(title) => create({ title })}
            onCreated={setOpen}
          />
        }
        trailing={
          <SearchInput value={search} onChange={setSearch} placeholder="Шукати за ознаками" />
        }
      />
    ),
    [create, creating, search, setOpen]
  )
  return (
    <Page>
      <PageHeader
        title="Червоні прапорці"
        subtitle="Ознаки клієнтів і вакансій, яких краще оминати."
        actions={actions}
      >
        {/* Nothing to search on an empty base: the field comes with the first flag. */}
        {(search || list.isLoading || list.items.length > 0) && toolbar}
      </PageHeader>
      <PageBody className="flex min-h-0 flex-col">
        <MasterDetail
          list={
            <VirtualList
              className="-ml-1 -mr-3 px-1"
              activeKey={open}
              items={list.items}
              loading={list.isLoading}
              getKey={(f) => f.id}
              estimateSize={FLAG_ROWS.height}
              hasMore={list.hasMore}
              loadingMore={list.loadingMore}
              onLoadMore={list.loadMore}
              empty={
                !list.isLoading &&
                (search.trim() ? (
                  <NoResults
                    hint={`За запитом «${search.trim()}» прапорців немає.`}
                    onReset={() => setSearch('')}
                  />
                ) : (
                  <EmptyState
                    illustration="flag"
                    title="Прапорців поки немає"
                    hint="Запишіть ознаку проблемного клієнта в полі вище, щойно на неї натрапите. Самому клієнтові можна поставити статус «Не працювати»."
                  />
                ))
              }
              renderItem={renderItem}
            />
          }
          detail={
            openRecord.failed ? (
              <RecordLoadError pane onRetry={openRecord.retry} onClose={() => setOpen(null)} />
            ) : current && current.id === open ? (
              <RedFlagDetail key={current.id} flag={current} onClose={() => setOpen(null)} />
            ) : null
          }
        />
      </PageBody>
    </Page>
  )
}
