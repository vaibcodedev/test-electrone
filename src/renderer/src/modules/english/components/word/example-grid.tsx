import type { ReactNode, ReactElement } from 'react'
import { cn } from '@/lib/utils'
import { useReadOnly } from '@/components/common/record/detail-mode-model'

/**
 * Example and its translation side by side once the pane is wide enough (a narrow one stacks them); while
 * reading, a missing translation doesn't keep an empty column.
 */
export function ExampleGrid({
  wide,
  children
}: {
  wide: boolean
  children: ReactNode
}): ReactElement {
  const readOnly = useReadOnly()
  return (
    <div className="@container">
      <div className={cn('grid gap-3', (wide || !readOnly) && '@md:grid-cols-2')}>{children}</div>
    </div>
  )
}
