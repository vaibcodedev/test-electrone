import { type ReactElement, useState } from 'react'
import { Plus } from 'lucide-react'
import { useInfiniteApi } from '@/api/query'
import { Page, PageHeader } from '@/components/layouts/page'
import { EmptyState } from '@/components/common/feedback/empty-state'
import { VirtualGrid } from '@/components/common/data/virtual-list'
import { TitleCount } from '@/components/common/data/title-count'
import { Button } from '@/components/ui/button'
import { bindMenu } from '@/components/common/record-menu'
import { TILES } from '../model/skeleton'
import { boardMenu } from '../model/board-menu'
import { BoardTile } from '../components/board-tile'
import { CreateBoardDialog } from '../components/create-board-dialog'
import { useRouteBaseEmpty } from '@/components/common/feedback/page-skeleton'

export function BoardsPage(): ReactElement {
  // Nothing in the section yet (the menu's counts): the empty state at once, no skeleton.
  const baseEmpty = useRouteBaseEmpty()
  const page = useInfiniteApi('boards', 'list', {}, { empty: baseEmpty })
  const [creating, setCreating] = useState(false)
  const n = page.items.length
  // A compact header (docs/design-system.md §10): the count beside the title instead of a subtitle line; only an
  // empty base says what boards are for.
  const blank = !page.isLoading && !n
  return (
    <Page>
      <PageHeader
        title={
          <>
            Дошки
            {n > 0 && (
              <TitleCount n={n} hasMore={page.hasMore} forms={['дошка', 'дошки', 'дошок']} />
            )}
          </>
        }
        subtitle={blank ? 'Окрема канбан-дошка на кожен проєкт.' : undefined}
        actions={
          <Button variant="lime" onClick={() => setCreating(true)}>
            <Plus /> Нова дошка
          </Button>
        }
      />
      <div className="flex min-h-0 flex-1 flex-col px-8 pb-6">
        <VirtualGrid
          items={page.items}
          loading={page.isLoading}
          getKey={(b) => b.id}
          minColumnWidth={TILES.minColumnWidth}
          rowHeight={TILES.rowHeight}
          hasMore={page.hasMore}
          loadingMore={page.loadingMore}
          onLoadMore={page.loadMore}
          renderItem={(b) => <BoardTile board={b} menu={bindMenu(boardMenu, b)} />}
          empty={
            !page.isLoading && (
              <EmptyState
                illustration="copy"
                title="Дошок поки немає"
                hint="Створіть дошку вручну або перетворіть ідею на дошку однією кнопкою."
                cta={{ label: 'Нова дошка', icon: Plus, onClick: () => setCreating(true) }}
              />
            )
          }
        />
      </div>
      <CreateBoardDialog open={creating} onOpenChange={setCreating} />
    </Page>
  )
}
