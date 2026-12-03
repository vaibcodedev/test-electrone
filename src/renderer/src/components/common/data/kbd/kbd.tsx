import type { ReactElement, ReactNode } from 'react'
import { Kbd as UiKbd } from '@/components/ui/kbd'

export function Kbd({
  children,
  className
}: {
  children: ReactNode
  className?: string
}): ReactElement {
  return <UiKbd className={className}>{children}</UiKbd>
}
