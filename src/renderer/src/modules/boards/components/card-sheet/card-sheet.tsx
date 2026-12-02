import type { ReactElement } from 'react'
import { SquareKanban } from 'lucide-react'
import type { BoardColumn } from '@shared/domain/boards'
import { useInPlaceApi } from '@/api/query'
import { RecordLoadError } from '@/components/common/feedback/record-load-error'
import { Sheet, SheetContent, SheetDescription, SheetTitle } from '@/components/ui/sheet'
import { EmptyState } from '@/components/common/feedback/empty-state'
import { RowSkeleton } from '@/components/common/feedback/row-skeleton'
import { guardSheet, useModeRef } from '@/components/common/record/detail-pane'
import { Skeleton } from '@/components/ui/skeleton'
import { CardEditor } from './card-editor'

/**
 * Right-side card editor, opened by ?card=<id>. A board passes its columns; anywhere else (the calendar) the
 * sheet loads them itself and offers «Відкрити дошку».
 */
export function CardSheet({
  cardId,
  columns,
  onClose
}: {
  cardId: string | null
  columns?: BoardColumn[]
  onClose: () => void
}): ReactElement {
  const record = useInPlaceApi('cards', 'get', cardId ?? '', { enabled: !!cardId })
  const { data: card } = record
  const board = useInPlaceApi('boards', 'details', card?.boardId ?? '', {
    enabled: !columns && !!card
  })
  const shownColumns = columns ?? board.data?.columns
  const failed = record.failed || (!columns && board.failed)
  const isLoading = record.isLoading || (!columns && board.isLoading)
  const retry = record.failed ? record.retry : board.retry
  const modeRef = useModeRef()
  const guard = guardSheet(modeRef, onClose)
  return (
    <Sheet open={!!cardId} onOpenChange={guard.onOpenChange}>
      <SheetContent
        onEscapeKeyDown={guard.onEscapeKeyDown}
        side="right"
        showCloseButton={false}
        className="w-full gap-0 p-0 sm:max-w-140"
      >
        {card && card.id === cardId && shownColumns ? (
          <CardEditor
            key={card.id}
            card={card}
            columns={shownColumns}
            boardLink={!columns}
            onClose={onClose}
            modeRef={modeRef}
          />
        ) : (
          <>
            <SheetTitle className="sr-only">Картка</SheetTitle>
            <SheetDescription className="sr-only">
              {failed ? 'Помилка' : isLoading ? 'Завантаження' : 'Картку не знайдено'}
            </SheetDescription>
            {failed ? (
              <RecordLoadError onRetry={retry} onClose={onClose} />
            ) : isLoading ? (
              <div className="flex flex-col gap-3 p-6">
                <Skeleton className="h-8 w-2/3" />
                <RowSkeleton />
                <RowSkeleton />
              </div>
            ) : (
              cardId && (
                <EmptyState
                  icon={SquareKanban}
                  title="Картку не знайдено"
                  hint="Можливо, вона в кошику."
                  cta={{ label: 'Закрити', onClick: onClose }}
                />
              )
            )}
          </>
        )}
      </SheetContent>
    </Sheet>
  )
}
