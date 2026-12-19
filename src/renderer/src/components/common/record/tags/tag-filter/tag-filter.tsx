import { memo, useState, type ReactElement } from 'react'
import { Tag as TagIcon, X } from 'lucide-react'
import type { EntityType } from '@shared/entity-types'
import { useApi } from '@/api/query'
import { cn } from '@/lib/utils'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList
} from '@/components/ui/command'
import { Button } from '@/components/ui/button'
import { ButtonGroup } from '@/components/ui/button-group'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { useInFilterRow } from '@/components/common/data/filter-bar'
import { TagOptionName } from '../tag-option-name'

/**
 * Tag filter dropdown for list pages. A chosen tag is neutral by default (it sits next to lime filter
 * chips: one accent per row); `tone="accent"` makes it lime when it is the screen's only filter.
 * `entityType`: the page's records. Only the tags those records carry are offered, with their count in this list: a
 * tag of another section (and the number of its records there) opened an empty «Нічого не знайдено».
 */
export const TagFilter = memo(function TagFilter({
  value,
  onChange,
  entityType,
  tone = 'neutral'
}: {
  value: string | undefined
  onChange: (id: string | undefined) => void
  entityType: EntityType
  tone?: 'accent' | 'neutral'
}): ReactElement | null {
  const { data: counted = [] } = useApi('tags', 'list', { type: entityType })
  const [open, setOpen] = useState(false)
  // In a page's toolbar row — the row's height (h-9), elsewhere small.
  const inRow = useInFilterRow()
  // The chosen tag stays in the list (and can be reset) even when its last record here is gone.
  const all = counted.filter((t) => t.usage > 0 || t.id === value)
  const current = all.find((t) => t.id === value)
  if (!all.length) return null
  const variant = current && tone === 'accent' ? 'lime' : 'soft'
  const chosen =
    current && tone === 'neutral' && 'bg-foreground/12 font-medium hover:bg-foreground/16'
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <ButtonGroup>
        <PopoverTrigger asChild>
          <Button
            variant={variant}
            size={inRow ? 'default' : 'sm'}
            className={cn('max-w-56', chosen)}
            title={current?.name}
          >
            <TagIcon />
            <span className="truncate">{current ? current.name : 'Мітка'}</span>
          </Button>
        </PopoverTrigger>
        {current && (
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                variant={variant}
                size={inRow ? 'icon' : 'icon-sm'}
                className={chosen || undefined}
                aria-label="Скинути мітку"
                onClick={() => onChange(undefined)}
              >
                <X />
              </Button>
            </TooltipTrigger>
            <TooltipContent>Скинути мітку</TooltipContent>
          </Tooltip>
        )}
      </ButtonGroup>
      <PopoverContent className="w-56 p-0" align="start">
        <Command>
          <CommandInput placeholder="Знайти мітку…" />
          <CommandList>
            <CommandEmpty>Нічого не знайдено</CommandEmpty>
            <CommandGroup>
              {all.map((t) => (
                <CommandItem
                  key={t.id}
                  value={t.name}
                  onSelect={() => {
                    onChange(t.id === value ? undefined : t.id)
                    setOpen(false)
                  }}
                >
                  <TagOptionName tag={t} />
                  <span className="shrink-0 text-meta text-muted-foreground">{t.usage}</span>
                </CommandItem>
              ))}
            </CommandGroup>
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  )
})
