import { useState, type ReactElement } from 'react'
import { Check, Plus, Tag as TagIcon } from 'lucide-react'
import type { Tag } from '@shared/domain/common'
import { useApi, useApiMutation } from '@/api/query'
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
import { useReadOnly } from './detail-mode-context'
import { TagChip } from './tag-chip'
import { TagList } from './tag-list'
import { TagOptionName } from './tag-option-name'
import { TAG_COLORS, TAG_NAME_MAX } from './tags-model'

/** Global tags picker: choose existing or create a new tag inline. */
export function TagPicker({
  value,
  onChange,
  className
}: {
  value: Tag[]
  onChange: (tagIds: string[]) => void
  className?: string
}): ReactElement {
  const viewMode = useReadOnly()
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const { data: all = [] } = useApi('tags', 'list', undefined, { enabled: !viewMode })
  const create = useApiMutation('tags', 'create')
  const selected = new Set(value.map((t) => t.id))
  const exact = all.some((t) => t.name.toLowerCase() === query.trim().toLowerCase())

  const toggle = (id: string): void => {
    const next = new Set(selected)
    if (next.has(id)) next.delete(id)
    else next.add(id)
    onChange([...next])
  }

  // Record view mode: tags as read-only chips; none — nothing (the field hides itself).
  if (viewMode)
    return value.length ? (
      <TagList tags={value} max={20} className={className} />
    ) : (
      <span data-empty />
    )
  return (
    <div className={cn('flex flex-wrap items-center gap-1.5', className)}>
      {/* Editable tags are full-size controls (h-8, body text): the picker is a form field, not a meta badge. */}
      {value.map((t) => (
        <TagChip key={t.id} tag={t} onRemove={() => toggle(t.id)} className="h-8 px-3 text-body" />
      ))}
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <Button
            variant="outline"
            size="sm"
            className="border-dashed text-muted-foreground hover:text-foreground"
            aria-label={value.length ? 'Додати мітку' : undefined}
          >
            {value.length ? <Plus /> : <TagIcon />}
            {value.length ? '' : 'Додати мітку'}
          </Button>
        </PopoverTrigger>
        <PopoverContent className="w-64 p-0" align="start">
          <Command>
            <CommandInput
              placeholder="Знайти або створити…"
              value={query}
              onValueChange={setQuery}
              maxLength={TAG_NAME_MAX}
            />
            <CommandList>
              <CommandEmpty>Міток поки немає — введіть назву, щоб створити</CommandEmpty>
              <CommandGroup>
                {all.map((t) => (
                  <CommandItem key={t.id} value={t.name} onSelect={() => toggle(t.id)}>
                    <TagOptionName tag={t} />
                    {selected.has(t.id) && <Check className="size-3.5" />}
                  </CommandItem>
                ))}
                {query.trim() && !exact && (
                  <CommandItem
                    value={`__create__${query}`}
                    disabled={create.isPending}
                    onSelect={() =>
                      // A failure is toasted by useApiMutation; the typed name stays in the field.
                      create.mutate(
                        { name: query.trim(), color: TAG_COLORS[all.length % TAG_COLORS.length] },
                        {
                          onSuccess: (tag) => {
                            onChange([...selected, tag.id])
                            setQuery('')
                          }
                        }
                      )
                    }
                  >
                    <Plus className="size-3.5 shrink-0" />
                    <span className="min-w-0 truncate">Створити «{query.trim()}»</span>
                  </CommandItem>
                )}
              </CommandGroup>
            </CommandList>
          </Command>
        </PopoverContent>
      </Popover>
    </div>
  )
}
