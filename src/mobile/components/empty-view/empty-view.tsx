import type { ReactElement, ReactNode } from 'react'
import type { LucideIcon } from 'lucide-react'
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from '@/components/ui/empty'

/**
 * An empty or nothing-found screen, the way Vault's `EmptyState` draws one (icon in a tinted circle, title, hint), in
 * the middle of the free space. No 3D picture: the phone app keeps its files small.
 */
export function EmptyView({
  icon: Icon,
  title,
  hint
}: {
  icon: LucideIcon
  title: string
  hint?: ReactNode
}): ReactElement {
  return (
    <Empty className="flex-1 justify-center py-12">
      <EmptyHeader>
        <EmptyMedia variant="icon" className="size-14 rounded-full bg-foreground/7">
          <Icon className="size-6 text-muted-foreground" />
        </EmptyMedia>
        <EmptyTitle className="text-lead font-medium">{title}</EmptyTitle>
        {hint && <EmptyDescription className="text-body">{hint}</EmptyDescription>}
      </EmptyHeader>
    </Empty>
  )
}
