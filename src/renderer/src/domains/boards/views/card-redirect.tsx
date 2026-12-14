import type { ReactElement } from 'react'
import { Navigate, useParams } from 'react-router'
import { StickyNote } from 'lucide-react'
import { useInPlaceApi } from '@/api/query'
import { LoadError } from '@/components/common/feedback/load-error'
import { EmptyState } from '@/components/common/feedback/empty-state'
import { PageSkeleton } from '@/components/common/feedback/page-skeleton'
import { useDelayedSkeleton } from '@/hooks/ui/use-skeleton'

/** /cards/:id (from search, links, notifications) → the card's board with the card sheet open. */
export function CardRedirect(): ReactElement {
  const { id = '' } = useParams()
  const record = useInPlaceApi('cards', 'get', id)
  const { data: card, isLoading } = record
  const skeleton = useDelayedSkeleton(isLoading)
  if (record.failed)
    return <LoadError title="Не вдалося завантажити картку" onRetry={record.retry} />
  if (skeleton) return <PageSkeleton kind="board" />
  if (!card)
    return (
      <EmptyState icon={StickyNote} title="Картку не знайдено" hint="Можливо, вона в кошику." />
    )
  return <Navigate to={`/boards/${card.boardId}?card=${card.id}`} replace />
}
