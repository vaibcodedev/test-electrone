import type { ReactElement } from 'react'
import { TriangleAlert } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { EmptyState } from '../empty-state'

/** A page whose main query failed: says so and retries (the global toast also logs it). */
export function LoadError({
  title,
  onRetry
}: {
  title: string
  onRetry: () => void
}): ReactElement {
  return (
    <EmptyState
      icon={TriangleAlert}
      title={title}
      hint="Спробуйте ще раз — дані на місці."
      action={
        <Button variant="lime" onClick={onRetry}>
          Повторити
        </Button>
      }
      className="h-full"
    />
  )
}
