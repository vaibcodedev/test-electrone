import { memo, useState, type ReactElement } from 'react'
import { Check, ChevronDown, X } from 'lucide-react'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { ButtonGroup } from '@/components/ui/button-group'
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList
} from '@/components/ui/command'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { TagDot } from '@/components/common/record/tags'
import { useInFilterRow } from '@/components/common/data/filter-bar'

export interface ValueFilterOption {
  value: string
  label: string
  /** Records with this value under the other filters; a zero is hidden unless it is the chosen one. */
  count?: number
  /**
   * Colour of a record that has one (a platform): a dot before the name in the list and in the chosen button, the
   * same legend as the records' own dots. No dot without it.
   */
  dot?: string
}

export interface ValueFilterGroup {
  heading?: string
  options: ValueFilterOption[]
}

/** The key of the «all» item: cmdk needs a value, and it must not clash with a person's own one. */
const ALL = '\u0000all'

const matches = (keywords: string[] | undefined, search: string): number => {
  const q = search.trim().toLocaleLowerCase('uk')
  return keywords?.some((k) => k.toLocaleLowerCase('uk').includes(q)) ? 1 : 0
}

/**
 * A filter by values the person adds (folders, topics, task types, companies, situations): one button with a
 * searchable list and counts, as `TagFilter`. Not chips: the number of such values has no limit, and 30 folders
 * took six rows of chips (docs/design-system.md → «Ряд фільтрів»). At rest the button names the group
 * («Усі теки»), a chosen value gets ✕ beside it. Options go in the order given (callers sort with
 * `naturalCompare`); the row is not drawn when there is nothing to pick.
 */
export const ValueFilter = memo(function ValueFilter({
  value,
  options,
  groups,
  onChange,
  allLabel,
  searchPlaceholder,
  resetLabel,
  className
}: {
  value: string | undefined
  /** A flat list; or `groups` with headings («Стандартні» / «Мої»). */
  options?: ValueFilterOption[]
  groups?: ValueFilterGroup[]
  onChange: (value: string | undefined) => void
  /** The trigger at rest and the first item: «Усі теки», «Усі компанії». */
  allLabel: string
  searchPlaceholder: string
  /** Name of ✕: «Скинути теку». */
  resetLabel: string
  className?: string
}): ReactElement | null {
  const [open, setOpen] = useState(false)
  // In a page's toolbar row — the row's height (h-9), elsewhere small.
  const inRow = useInFilterRow()
  const visible = (groups ?? [{ options: options ?? [] }])
    .map((g) => ({
      ...g,
      options: g.options.filter((o) => o.count === undefined || o.count > 0 || o.value === value)
    }))
    .filter((g) => g.options.length > 0)
  const flat = visible.flatMap((g) => g.options)
  // With counts known, a single value would show the same records as «all» (as FilterChips).
  const counted = flat.length > 0 && flat.every((o) => o.count !== undefined)
  if (value === undefined && flat.length < (counted ? 2 : 1)) return null

  const current = flat.find((o) => o.value === value)
  const label = current?.label ?? value
  const pick = (next: string | undefined): void => {
    onChange(next)
    setOpen(false)
  }
  const chosen = value !== undefined && 'bg-foreground/12 font-medium hover:bg-foreground/16'

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <ButtonGroup className={className}>
        <PopoverTrigger asChild>
          <Button
            variant="soft"
            size={inRow ? 'default' : 'sm'}
            className={cn('max-w-72', chosen)}
            title={value !== undefined ? label : undefined}
          >
            {current?.dot && <TagDot color={current.dot} className="size-2" />}
            <span className="truncate">{value !== undefined ? label : allLabel}</span>
            <ChevronDown className="opacity-50" />
          </Button>
        </PopoverTrigger>
        {value !== undefined && (
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                variant="soft"
                size={inRow ? 'icon' : 'icon-sm'}
                className={chosen || undefined}
                aria-label={resetLabel}
                onClick={() => onChange(undefined)}
              >
                <X />
              </Button>
            </TooltipTrigger>
            <TooltipContent>{resetLabel}</TooltipContent>
          </Tooltip>
        )}
      </ButtonGroup>
      <PopoverContent className="w-80 p-0" align="start">
        {/* By the label, not the stored key («proposal» must not match «Відгук»). */}
        <Command filter={(_v, search, keywords) => matches(keywords, search)}>
          <CommandInput placeholder={searchPlaceholder} />
          <CommandList>
            <CommandEmpty>Нічого не знайдено</CommandEmpty>
            <CommandGroup>
              <CommandItem value={ALL} keywords={[allLabel]} onSelect={() => pick(undefined)}>
                <span className="flex-1">{allLabel}</span>
                {value === undefined && <Check />}
              </CommandItem>
            </CommandGroup>
            {visible.map((g, i) => (
              <CommandGroup key={g.heading ?? i} heading={g.heading}>
                {g.options.map((o) => (
                  <CommandItem
                    key={o.value}
                    value={o.value}
                    keywords={[o.label]}
                    onSelect={() => pick(o.value)}
                  >
                    {o.dot && <TagDot color={o.dot} className="size-2" />}
                    <span className="min-w-0 flex-1 truncate" title={o.label}>
                      {o.label}
                    </span>
                    {o.value === value && <Check />}
                    {o.count !== undefined && (
                      <span className="text-meta text-muted-foreground tabular-nums">
                        {o.count}
                      </span>
                    )}
                  </CommandItem>
                ))}
              </CommandGroup>
            ))}
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  )
})
