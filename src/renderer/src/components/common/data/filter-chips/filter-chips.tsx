import { memo, type ReactElement } from 'react'
import { cn } from '@/lib/utils'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { useFilterControlSize } from '@/components/common/data/filter-bar'
import { ALL_CHIP, NEUTRAL_CHIP, type ChipOption } from './filter-chips-model'

/**
 * Pill filter chips (shadcn ToggleGroup, variant "chip": selected = lime). `allLabel` adds a "show all" chip.
 * `tone="neutral"` — the second and further groups of a filter row (docs/design-system.md → Переключатели).
 * A chip with `count: 0` is hidden unless it is selected, and a row with nothing to pick is not drawn at all:
 * no «Djinni 0 · DOU 0» above an empty state, and no «Усі» + one chip that would show the same records
 * (docs/design-system.md → Ряд фильтров). A selected chip always stays, so the filter can be turned off.
 */
function FilterChipsOf<T extends string>({
  options,
  value,
  onChange,
  allLabel,
  className,
  size,
  tone = 'accent',
  label
}: {
  options: ChipOption<T>[]
  value: T | undefined
  onChange: (value: T | undefined) => void
  allLabel?: string
  className?: string
  /** `touch` — 44px, the phone app. Unset: the row's height in a page's toolbar (h-9), `sm` elsewhere. */
  size?: 'sm' | 'xs' | 'default' | 'touch'
  tone?: 'accent' | 'neutral'
  /** Name of the group for screen readers («Сайт», «Стадія»). */
  label?: string
}): ReactElement | null {
  const sized = useFilterControlSize(size)
  const itemClass = tone === 'neutral' ? NEUTRAL_CHIP : undefined
  const visible = options.filter((o) => o.count === undefined || o.count > 0 || o.value === value)
  if (value === undefined && visible.length < (allLabel ? 2 : 1)) return null
  return (
    <ToggleGroup
      type="single"
      variant="chip"
      size={sized}
      value={value ?? (allLabel ? ALL_CHIP : '')}
      onValueChange={(v) => {
        if (!v) return onChange(undefined)
        onChange(v === ALL_CHIP ? undefined : (v as T))
      }}
      className={className}
      aria-label={label}
    >
      {allLabel && (
        <ToggleGroupItem value={ALL_CHIP} className={itemClass}>
          {allLabel}
        </ToggleGroupItem>
      )}
      {visible.map((o) => (
        <ToggleGroupItem key={o.value} value={o.value} className={itemClass}>
          {o.dot && <span aria-hidden className={cn('size-2 shrink-0 rounded-full', o.dot)} />}
          {/* A long label (folder name) ends with «…» instead of pushing the rest of the row down. */}
          <span className="max-w-[24ch] truncate" title={o.label}>
            {o.label}
          </span>
          {/* muted, not opacity-55: a faded count fell below 4.5:1 in the light theme. */}
          {o.count !== undefined && (
            <span className="shrink-0 tabular-nums text-muted-foreground in-data-[state=on]:text-current in-data-[state=on]:opacity-70">
              {o.count}
            </span>
          )}
        </ToggleGroupItem>
      ))}
    </ToggleGroup>
  )
}

/** Memo: in a page toolbar it draws again only when its own value, options or handler change. */
export const FilterChips = memo(FilterChipsOf) as typeof FilterChipsOf
