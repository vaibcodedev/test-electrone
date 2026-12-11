import { useState, type ReactElement } from 'react'
import { Star } from 'lucide-react'
import { FilterChips } from '@/components/common/data/filter-chips'
import { SearchInput } from '@/components/common/data/search-input'
import { Segmented } from '@/components/common/form/segmented'
import { TagDot } from '@/components/common/record/tags/tag-dot'
import { Toggle } from '@/components/ui/toggle'
import { FAVORITE_ON, type Control } from '../../model/filters'
import { FilterPick } from '../filter-pick'

/**
 * A section's filter row, laid out the way Vault's `FilterBar` wraps on a narrow page: the chips and the buttons with
 * lists first, «Обране» and «Мітка» after them, the search on a line of its own under them (a month is drawn by
 * filtered-section, over the totals). A list of a button opens
 * under the row, one at a time.
 */
export function SectionFilters({
  controls,
  search,
  placeholder,
  onSet,
  onSearch
}: {
  controls: Control[]
  search: string
  /** None — the page has no search. */
  placeholder?: string
  onSet: (id: string, value: string | undefined) => void
  onSearch: (text: string) => void
}): ReactElement {
  const [open, setOpen] = useState<string | null>(null)
  const row = controls.filter((c) => c.kind !== 'month')
  const draw = (c: Control): ReactElement | null => {
    switch (c.kind) {
      case 'segment':
        return (
          <Segmented
            key={c.id}
            size="touch"
            label={c.label}
            value={c.value}
            onChange={(v) => onSet(c.id, v)}
            options={c.options.map((o) => ({
              value: o.value,
              count: o.count,
              label: o.dot ? (
                <>
                  <TagDot color={o.dot} />
                  {o.label}
                </>
              ) : (
                o.label
              )
            }))}
          />
        )
      case 'chips':
        return (
          <FilterChips
            key={c.id}
            size="touch"
            label={c.label}
            allLabel={c.allLabel}
            tone={c.tone}
            value={c.value}
            onChange={(v) => onSet(c.id, v)}
            options={c.options.map(({ value, label, count }) => ({ value, label, count }))}
          />
        )
      case 'pick':
        return (
          <FilterPick
            key={c.id}
            control={c}
            open={open === c.id}
            onOpenChange={(o) => setOpen(o ? c.id : null)}
            onChange={(v) => onSet(c.id, v)}
          />
        )
      case 'favorite':
        return (
          <Toggle
            key={c.id}
            variant="chip-neutral"
            size="touch"
            pressed={c.value}
            onPressedChange={(on) => onSet(c.id, on ? FAVORITE_ON : undefined)}
          >
            <Star className={c.value ? 'fill-current' : undefined} /> Обране
          </Toggle>
        )
      case 'month':
        return null
    }
  }
  return (
    <div className="flex flex-col gap-3">
      {row.length > 0 && <div className="flex flex-wrap items-center gap-2">{row.map(draw)}</div>}
      {placeholder !== undefined && (
        <SearchInput
          value={search}
          onChange={onSearch}
          placeholder={placeholder}
          className="h-11 w-full"
        />
      )}
    </div>
  )
}
