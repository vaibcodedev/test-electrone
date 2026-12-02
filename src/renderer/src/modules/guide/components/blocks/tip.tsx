import type { ReactElement, ReactNode } from 'react'
import { Badge } from '@/components/ui/badge'

export function Tip({ children }: { children: ReactNode }): ReactElement {
  return (
    <div className="flex max-w-[72ch] items-start gap-2.5 rounded-2xl bg-card px-4 py-3 text-body leading-relaxed text-foreground/85">
      <Badge variant="soft" className="mt-0.5 h-5 shrink-0">
        Порада
      </Badge>
      <span>{children}</span>
    </div>
  )
}
