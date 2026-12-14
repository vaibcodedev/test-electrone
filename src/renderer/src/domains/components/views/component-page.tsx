import type { ReactElement } from 'react'
import { useNavigate, useParams } from 'react-router'
import { ArrowLeft, SearchX } from 'lucide-react'
import { useInPlaceApi } from '@/api/query'
import { LoadError } from '@/components/common/feedback/load-error'
import { EmptyState } from '@/components/common/feedback/empty-state'
import { PageSkeleton } from '@/components/common/feedback/page-skeleton'
import { ComponentEditor } from '../components/component-editor'
import { useDelayedSkeleton } from '@/hooks/ui/use-skeleton'

export function ComponentPage(): ReactElement {
  const { id = '' } = useParams()
  const navigate = useNavigate()
  const record = useInPlaceApi('components', 'get', id)
  const { data, isLoading } = record
  const skeleton = useDelayedSkeleton(isLoading)
  if (record.failed)
    return <LoadError title="Не вдалося завантажити компонент" onRetry={record.retry} />
  if (skeleton) return <PageSkeleton kind="detail" />
  if (!data)
    return (
      <EmptyState
        icon={SearchX}
        title="Компонент не знайдено"
        hint="Можливо, він у кошику."
        cta={{
          label: 'До всіх компонентів',
          icon: ArrowLeft,
          onClick: () => void navigate('/components')
        }}
      />
    )
  return <ComponentEditor key={data.id} item={data} />
}
