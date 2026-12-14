import { useMemo, useState, type ReactElement } from 'react'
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
import { useBoardActions } from '../hooks/use-board-actions'
import { BoardHeader } from '../components/board-header'
import { KanbanView } from '../components/kanban/kanban-view'
import { ListView } from '../components/list-view'
import { CalendarView } from '../components/calendar-view'
import { CardSheet } from '../components/card-sheet/card-sheet'
import { CardTemplatesDialog } from '../components/templates/card-templates-dialog'
import { CardTemplateDialog } from '../components/templates/card-template-dialog'
import { CardTemplatesContext, type CardTemplatesValue } from '../model/card-templates'
import { useDelayedSkeleton } from '@/hooks/ui/use-skeleton'

export function BoardPage(): ReactElement {
  const { id = '' } = useParams()
  const navigate = useNavigate()
  const record = useInPlaceApi('boards', 'details', id)
  const { data: details, isLoading } = record
  const skeleton = useDelayedSkeleton(isLoading)
  const view = useBoardView()
  // The route's board: the same id the details were loaded by.
  const boardActions = useBoardActions(id)
  const [cardId, setCardId] = useSearchParam('card')
  // «Шаблони карток»: the list (board menu, «Керувати шаблонами») or straight a new one («Створити шаблон»).
  const [templatesView, setTemplatesView] = useState<'list' | 'create' | null>(null)
  const boardId = details?.board.id ?? ''
  const cardTemplates = details?.board.cardTemplates
  const templates = useMemo<CardTemplatesValue>(
    () => ({
      boardId,
      templates: cardTemplates ?? [],
      manage: (create) => setTemplatesView(create ? 'create' : 'list')
    }),
    [boardId, cardTemplates]
  )

  if (record.failed)
    return <LoadError title="Не вдалося завантажити дошку" onRetry={record.retry} />
  if (skeleton) return <PageSkeleton kind="board" />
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
    <CardTemplatesContext value={templates}>
      <Page>
        <BoardHeader key={details.board.id} board={details.board} actions={boardActions} />
        <div className="min-h-0 flex-1">
          {view === 'kanban' && <KanbanView details={details} onOpenCard={setCardId} />}
          {view === 'list' && <ListView details={details} onOpenCard={setCardId} />}
          {view === 'calendar' && (
            <CalendarView boardId={details.board.id} onOpenCard={setCardId} />
          )}
        </div>
        <CardSheet cardId={cardId} columns={details.columns} onClose={() => setCardId(null)} />
        <CardTemplatesDialog
          boardId={details.board.id}
          templates={templates.templates}
          open={templatesView === 'list'}
          onOpenChange={(open) => !open && setTemplatesView(null)}
        />
        <CardTemplateDialog
          boardId={details.board.id}
          template={null}
          open={templatesView === 'create'}
          onOpenChange={(open) => !open && setTemplatesView(null)}
        />
      </Page>
    </CardTemplatesContext>
  )
}
