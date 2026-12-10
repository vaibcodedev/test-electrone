import type { ReactElement, ReactNode } from 'react'
import { cn } from '@/lib/utils'

/**
 * The paper panel on the sage frame — Vault's page panel (`.panel`, 28px corners): every screen's content sits in one.
 * It comes in with the house «page» motion (none when the system asks for less motion).
 */
export function PaperPanel({
  children,
  className
}: {
  children: ReactNode
  className?: string
}): ReactElement {
  return (
    <section
      className={cn('panel flex min-h-0 animate-page flex-col gap-6 px-4 pt-6 pb-8', className)}
    >
      {children}
    </section>
  )
}
