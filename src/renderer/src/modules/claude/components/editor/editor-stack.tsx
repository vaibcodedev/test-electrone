import type { ReactElement, ReactNode } from 'react'
import { cn } from '@/lib/utils'

/** Vertical rhythm for editor bodies: one gap everywhere. */
export function EditorStack({
  children,
  className
}: {
  children: ReactNode
  className?: string
}): ReactElement {
  return <div className={cn('flex flex-col gap-5', className)}>{children}</div>
}
