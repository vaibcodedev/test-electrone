import type { ReactElement, ReactNode } from 'react'
import { cn } from '@/lib/utils'

/**
 * The row of a record's properties under its title (status, «Де», project) — chips that wrap, in a record that
 * saves itself (`saveModel: 'auto'`, docs/design-system.md → Перегляд і редагування запису). The main text goes under
 * it at full width.
 */
export function PropertyRow({
  children,
  className
}: {
  children: ReactNode
  className?: string
}): ReactElement {
  return (
    <div
      role="group"
      aria-label="Властивості"
      className={cn('flex flex-wrap items-center gap-2', className)}
    >
      {children}
    </div>
  )
}
