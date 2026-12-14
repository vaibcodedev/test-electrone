import type { ReactElement } from 'react'
import { useNavigate, useParams } from 'react-router'
import { ArrowLeft, LayoutGrid } from 'lucide-react'
import { useInPlaceApi } from '@/api/query'
import { LoadError } from '@/components/common/feedback/load-error'
import { EmptyState } from '@/components/common/feedback/empty-state'
import { PageSkeleton } from '@/components/common/feedback/page-skeleton'
import { MoodboardBoard } from './moodboard-board'
import { useDelayedSkeleton } from '@/hooks/ui/use-skeleton'

export function MoodboardPage(): ReactElement {
  const { id = '' } = useParams()
  const navigate = useNavigate()
  const record = useInPlaceApi('moodboards', 'details', id)
  const { data, isLoading } = record
  const skeleton = useDelayedSkeleton(isLoading)
  if (record.failed)
    return <LoadError title="Не вдалося завантажити добірку" onRetry={record.retry} />
  if (skeleton) return <PageSkeleton kind="detail" />
  if (!data)
    return (
      <EmptyState
        icon={LayoutGrid}
        title="Добірку не знайдено"
        hint="Можливо, вона в кошику."
        cta={{ label: 'До дизайнів', icon: ArrowLeft, onClick: () => navigate('/designs') }}
      />
    )
  return <MoodboardBoard key={data.id} board={data} />
}
