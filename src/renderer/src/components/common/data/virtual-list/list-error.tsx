import type { ReactElement } from 'react'
import { RotateCcw, TriangleAlert } from 'lucide-react'
import { EmptyState } from '@/components/common/feedback/empty-state'

/** A failed list request is not an empty list: «… поки немає» would invite duplicates. */
export function ListError({ onRetry }: { onRetry?: () => void }): ReactElement {
  return (
    <EmptyState
      icon={TriangleAlert}
      title="Не вдалося завантажити список"
      hint="Дані на місці — спробуйте ще раз."
      cta={onRetry && { label: 'Повторити', icon: RotateCcw, onClick: onRetry }}
    />
  )
}
