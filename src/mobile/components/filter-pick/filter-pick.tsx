import { useState, type ReactElement } from 'react'
import { ArrowUpDown, ChevronDown, Tag as TagIcon, X } from 'lucide-react'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { ButtonGroup } from '@/components/ui/button-group'
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { SearchInput } from '@/components/common/data/search-input'
import { TagDot } from '@/components/common/record/tags/tag-dot'
import type { Choice, Control } from '../../model/filters'
import { useTagColors } from '../../lib/tag-colors'

type Pick = Extract<Control, { kind: 'pick' }>

/** Value of the «all» chip: ToggleGroup needs one, and no real option uses it. */
const ALL = '\u0000all'
/** From this many values the list gets its own search. */
const SEARCH_FROM = 10

const CHOSEN = 'bg-foreground/12 font-medium hover:bg-foreground/16'

/**
 * Vault's `ValueFilter` / `TagFilter` on the phone: the same button («Усі теки» ▾, a chosen value with ✕), but the
 * list opens under the filter row as neutral chips (the lime stays the row's main filter) instead of a popover (the phone app's CSP has no room for Radix popovers).
 * The root takes no box (`contents`): the button stays in the row, the list takes a line of its own at the row's end.
 */
export function FilterPick({
  control,
  open,
  onOpenChange,
  onChange
}: {
  control: Pick
  open: boolean
  onOpenChange: (open: boolean) => void
  onChange: (value: string | undefined) => void
}): ReactElement | null {
  const colors = useTagColors()
  const [find, setFind] = useState('')
  const { value, allLabel } = control
  const dotOf = (o: Choice): string | null | undefined =>
    control.icon === 'tag' ? (colors.get(o.value) ?? null) : o.dot
  const groups = control.groups
    .map((g) => ({
      ...g,
      options: g.options.filter((o) => o.count === undefined || o.count > 0 || o.value === value)
    }))
    .filter((g) => g.options.length)
  const flat = groups.flatMap((g) => g.options)
  // With counts known, a single value would show the same records as «all» (as FilterChips).
  const counted = flat.length > 0 && flat.every((o) => o.count !== undefined)
  if (value === undefined && flat.length < (counted && allLabel ? 2 : 1)) return null

  const current = flat.find((o) => o.value === value)
  const label = current?.label ?? value ?? allLabel ?? control.placeholder ?? ''
  const q = find.trim().toLocaleLowerCase('uk')
  const shown = groups
    .map((g) => ({
      ...g,
      options: q ? g.options.filter((o) => o.label.toLocaleLowerCase('uk').includes(q)) : g.options
    }))
    .filter((g) => g.options.length)
  const pick = (next: string): void => {
    // An order is always chosen: tapping it again only closes the list.
    if (next || allLabel || control.resetLabel) onChange(next === ALL || !next ? undefined : next)
    onOpenChange(false)
  }
  const Icon = control.icon === 'tag' ? TagIcon : control.icon === 'sort' ? ArrowUpDown : null
  const reset = !!control.resetLabel && value !== undefined
  const chosen = value !== undefined && (!!allLabel || !!control.resetLabel)

  return (
    <Collapsible open={open} onOpenChange={onOpenChange} className="contents">
      <ButtonGroup className="max-w-full min-w-0">
        <CollapsibleTrigger asChild>
          <Button
            variant="soft"
            size="lg"
            className={cn('min-w-0 px-4', chosen && CHOSEN)}
            aria-label={control.icon === 'sort' ? `Порядок: ${label}` : undefined}
          >
            {Icon && <Icon />}
            {current && dotOf(current) !== undefined && (
              <TagDot color={dotOf(current) ?? null} className="size-2" />
            )}
            <span className="truncate">{label}</span>
            <ChevronDown className={cn('opacity-50 transition-transform', open && 'rotate-180')} />
          </Button>
        </CollapsibleTrigger>
        {reset && (
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                variant="soft"
                size="icon-lg"
                className={CHOSEN}
                aria-label={control.resetLabel}
                onClick={() => onChange(undefined)}
              >
                <X />
              </Button>
            </TooltipTrigger>
            <TooltipContent>{control.resetLabel}</TooltipContent>
          </Tooltip>
        )}
      </ButtonGroup>
      {/* min-w-0: a long tag is cut with «…» instead of widening the page. */}
      <CollapsibleContent className="order-last max-w-full min-w-0 basis-full">
        <div className="flex flex-col gap-3 rounded-2xl bg-surface p-3">
          {control.find && flat.length >= SEARCH_FROM && (
            <SearchInput
              value={find}
              onChange={setFind}
              placeholder={control.find}
              className="h-11 w-full"
            />
          )}
          <ToggleGroup
            type="single"
            variant="chip-neutral"
            size="touch"
            value={value ?? (allLabel ? ALL : '')}
            onValueChange={pick}
            aria-label={allLabel ?? control.placeholder}
            className="w-full"
          >
            {allLabel && !q && <ToggleGroupItem value={ALL}>{allLabel}</ToggleGroupItem>}
            {shown.map((g, i) => [
              g.heading && (
                <span
                  key={`h${i}`}
                  className="basis-full pt-1 text-caption font-semibold text-muted-foreground"
                >
                  {g.heading}
                </span>
              ),
              ...g.options.map((o) => (
                <ToggleGroupItem key={o.value} value={o.value} className="max-w-full">
                  {dotOf(o) !== undefined && <TagDot color={dotOf(o) ?? null} className="size-2" />}
                  <span className="truncate">{o.label}</span>
                  {o.count !== undefined && (
                    <span className="shrink-0 text-muted-foreground tabular-nums in-data-[state=on]:text-current in-data-[state=on]:opacity-70">
                      {o.count}
                    </span>
                  )}
                </ToggleGroupItem>
              ))
            ])}
            {!shown.length && (
              <span className="px-1 text-body text-muted-foreground">Нічого не знайдено</span>
            )}
          </ToggleGroup>
        </div>
      </CollapsibleContent>
    </Collapsible>
  )
}
