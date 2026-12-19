import { memo, type ReactElement, type ReactNode } from 'react'
import { cn } from '@/lib/utils'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { useFilterControlSize } from '@/components/common/data/filter-bar'

/**
 * Segmented control (shadcn ToggleGroup, variant "segment"): exactly one option is always selected. `count` —
 * a muted number after the label («Клієнти 12»); leave it out while the number would mislead (more pages).
 */
function SegmentedOf<T extends string>({
  options,
  value,
  onChange,
  className,
  size,
  label,
  wrap
}: {
  options: { value: T; label: ReactNode; title?: string; count?: number }[]
  value: T
  onChange: (value: T) => void
  className?: string
  /** `touch` — 44px, the phone app. Unset: the row's height in a page's toolbar (h-9), `sm` elsewhere. */
  size?: 'sm' | 'xs' | 'default' | 'touch'
  /** Name of the group for screen readers («Для чого»). */
  label?: string
  /** Options go onto a second row when the group doesn't fit (a form field on a narrow page) — no side scroll. */
  wrap?: boolean
}): ReactElement {
  const sized = useFilterControlSize(size)
  return (
    <ToggleGroup
      type="single"
      variant="segment"
      size={sized}
      value={value}
      onValueChange={(v) => v && onChange(v as T)}
      className={cn(wrap && 'data-[variant=segment]:flex-wrap', className)}
      aria-label={label}
    >
      {options.map((o) => {
        const item = (
          <ToggleGroupItem key={o.value} value={o.value} aria-label={o.title}>
            {o.label}
            {o.count !== undefined && (
              <span className="tabular-nums text-muted-foreground">{o.count}</span>
            )}
          </ToggleGroupItem>
        )
        // An icon-only segment explains itself in a Tooltip, like every icon button (docs/design-system.md → Кнопки).
        return o.title ? (
          <Tooltip key={o.value}>
            <TooltipTrigger asChild>{item}</TooltipTrigger>
            <TooltipContent>{o.title}</TooltipContent>
          </Tooltip>
        ) : (
          item
        )
      })}
    </ToggleGroup>
  )
}

/** Memo: in a page toolbar it draws again only when its own value, options or handler change. */
export const Segmented = memo(SegmentedOf) as typeof SegmentedOf
