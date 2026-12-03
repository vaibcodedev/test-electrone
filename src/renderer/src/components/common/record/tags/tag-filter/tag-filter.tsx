import { useState, type ReactElement } from 'react'
import { Tag as TagIcon, X } from 'lucide-react'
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
import { TagOptionName } from '../tag-option-name'

/**
 * Tag filter dropdown for list pages. A chosen tag is neutral by default (it sits next to lime filter
 * chips: one accent per row); `tone="accent"` makes it lime when it is the screen's only filter.
 */
export function TagFilter({
  value,
  onChange,
  tone = 'neutral'
}: {
  value: string | undefined
  onChange: (id: string | undefined) => void
  tone?: 'accent' | 'neutral'
}): ReactElement | null {
  const { data: all = [] } = useApi('tags', 'list')
  const [open, setOpen] = useState(false)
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
            size="sm"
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
                size="icon-sm"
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
}
