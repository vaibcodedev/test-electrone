import type { ReactElement } from 'react'
import { X } from 'lucide-react'
import type { Tag } from '@shared/domain/common'
import { cn } from '@/lib/utils'
import { Badge } from '@/components/ui/badge'
import { IconAction } from '@/components/common/actions/icon-action'
import { TagDot } from '../tag-dot'

export function TagChip({
  tag,
  onRemove,
  onClick,
  className
}: {
  tag: Pick<Tag, 'name' | 'color'>
  onRemove?: () => void
  onClick?: () => void
  className?: string
}): ReactElement {
  return (
    <Badge
      variant="soft"
      onClick={onClick}
      title={tag.name}
      // min-w-0 shrink: Badge itself never shrinks — a long tag in a row that doesn't wrap ends with «…» instead.
      className={cn(
        'h-6 min-w-0 shrink justify-start gap-1.5 text-foreground',
        onClick && 'cursor-pointer hover:bg-foreground/10',
        onRemove && 'pr-1',
        className
      )}
    >
      <TagDot color={tag.color} />
      {/* A long tag name ends with «…» (full name on hover) instead of leaving the row. */}
      <span className="min-w-0 truncate">{tag.name}</span>
      {onRemove && (
        // 24px target inside the 32px chip (WCAG 2.5.8); the icon stays small. Named and with a tooltip like every
        // icon button.
        <IconAction
          label={`Прибрати мітку «${tag.name}»`}
          className="-mr-0.5 shrink-0 rounded-full text-muted-foreground hover:bg-transparent hover:text-foreground"
          onClick={(e) => {
            e.stopPropagation()
            onRemove()
          }}
        >
          <X className="size-3" />
        </IconAction>
      )}
    </Badge>
  )
}
