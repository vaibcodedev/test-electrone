import { memo, type ReactElement } from 'react'
import type { TagWithUsage } from '@shared/domain/common'
import { Badge } from '@/components/ui/badge'
import { Item, ItemActions, ItemContent, ItemMedia, ItemTitle } from '@/components/ui/item'
import { cn } from '@/lib/utils'

/**
 * A tag in the list of the tags page: its colour, name and how many records carry it; the picked one is ink. Memo:
 * picking another tag (?tag=) draws only the two rows whose `active` changed.
 */
export const TagListItem = memo(function TagListItem({
  tag: t,
  active,
  onPick
}: {
  tag: TagWithUsage
  active: boolean
  onPick: (id: string) => void
}): ReactElement {
  return (
    <Item asChild size="xs" variant={active ? 'active' : 'default'} className="px-3">
      <button
        type="button"
        className="w-full text-left"
        onClick={() => onPick(t.id)}
        aria-current={active || undefined}
      >
        <ItemMedia>
          <span
            className="size-2.5 rounded-full"
            style={{ background: t.color ?? 'var(--muted-foreground)' }}
          />
        </ItemMedia>
        <ItemContent className="min-w-0">
          <ItemTitle className="w-full truncate font-normal" title={t.name}>
            {t.name}
          </ItemTitle>
        </ItemContent>
        <ItemActions>
          <Badge
            variant="soft"
            className={cn('tabular-nums', active && 'bg-ink-foreground/10 text-ink-foreground')}
          >
            {t.usage}
          </Badge>
        </ItemActions>
      </button>
    </Item>
  )
})
