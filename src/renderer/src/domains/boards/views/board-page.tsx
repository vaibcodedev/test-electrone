import type { ReactElement } from 'react'
import { useNavigate, useParams } from 'react-router'
import { SquareKanban } from 'lucide-react'
import { useInPlaceApi } from '@/api/query'
import { useSearchParam } from '@/hooks/nav/use-search-param'
import { LoadError } from '@/components/common/feedback/load-error'
import { EmptyState } from '@/components/common/feedback/empty-state'
import { Page } from '@/components/layouts/page'
import { PageSkeleton } from '@/components/common/feedback/page-skeleton'
import { Button } from '@/components/ui/button'
import { useBoardView } from '../hooks/use-board-view'
import { BoardHeader } from '../components/board-header'
import { KanbanView } from '../components/kanban/kanban-view'
import { ListView } from '../components/list-view'
import { CalendarView } from '../components/calendar-view'
import { CardSheet } from '../components/card-sheet/card-sheet'

export function BoardPage(): ReactElement {
  const { id = '' } = useParams()
  const navigate = useNavigate()
  const record = useInPlaceApi('boards', 'details', id)
  const { data: details, isLoading } = record
  const view = useBoardView()
  const [cardId, setCardId] = useSearchParam('card')

  if (record.failed)
    return <LoadError title="Не вдалося завантажити дошку" onRetry={record.retry} />
  if (isLoading) return <PageSkeleton kind="board" />
  if (!details) {
    return (
      <EmptyState
        icon={SquareKanban}
        title="Дошку не знайдено"
        hint="Можливо, вона в кошику."
        action={
          <Button variant="soft" onClick={() => navigate('/boards')}>
            Усі дошки
          </Button>
        }
      />
    )
  }

  return (
    <Page>
      <BoardHeader key={details.board.id} board={details.board} />
      <div className="min-h-0 flex-1">
        {view === 'kanban' && <KanbanView details={details} onOpenCard={setCardId} />}
        {view === 'list' && <ListView details={details} onOpenCard={setCardId} />}
        {view === 'calendar' && <CalendarView boardId={details.board.id} onOpenCard={setCardId} />}
      </div>
      <CardSheet cardId={cardId} columns={details.columns} onClose={() => setCardId(null)} />
    </Page>
  )
}
