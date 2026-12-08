import type { ReactElement } from 'react'
import { LayoutGrid } from 'lucide-react'
import type { Moodboard } from '@shared/domain/designs'
import { useInfiniteApi } from '@/api/query'
import { useDebounced } from '@/hooks/ui/use-debounced'
import { VirtualGrid } from '@/components/common/data/virtual-list'
import { NoResults } from '@/components/common/feedback/no-results'
import { noResultsHint } from '@/components/common/data/filter-helpers'
import { MoodboardTile } from '../moodboard-tile'

export function MoodboardGrid({
  search,
  onReset,
  onOpen
}: {
  search: string
  onReset: () => void
  onOpen: () => void
}): ReactElement {
  const q = useDebounced(search.trim())
  const list = useInfiniteApi('moodboards', 'list', { search: q || undefined })
  return (
    <div className="flex h-[min(60vh,560px)] min-h-0 flex-col">
      <VirtualGrid<Moodboard>
        className="-ml-1 -mr-3 px-1"
        items={list.items}
        loading={list.isLoading}
        getKey={(b) => b.id}
        minColumnWidth={176}
        rowHeight={150}
        gap={12}
        hasMore={list.hasMore}
        loadingMore={list.loadingMore}
        onLoadMore={list.loadMore}
        error={list.isError}
        onRetry={() => void list.refetch()}
        empty={
          list.showEmpty && (
            <NoResults icon={LayoutGrid} hint={noResultsHint(search, false)} onReset={onReset} />
          )
        }
        renderItem={(b) => <MoodboardTile board={b} layout="grid" onOpen={onOpen} />}
      />
    </div>
  )
}
