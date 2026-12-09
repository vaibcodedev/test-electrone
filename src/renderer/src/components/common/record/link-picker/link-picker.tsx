import { useState, type ReactElement } from 'react'
import { Plus } from 'lucide-react'
import type { EntityRef, EntitySummary } from '@shared/domain/common'
import { refKey } from '@shared/wikilinks'
import { useApiMutation } from '@/api/query'
import { useEntitySearch } from '@/hooks/app/use-entity-search'
import { Button } from '@/components/ui/button'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandList
} from '@/components/ui/command'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { EntityOption } from '../entity-options'

const LINKS_HINT =
  'Пов’яжіть запис з іншим — ідею з дошкою, помилку зі сніпетом. Зв’язок видно з обох записів.'

/**
 * «Зв’язати»: finds any record and links it to `entity` — the record itself and what is tied already are hidden.
 * `hint` — the tooltip, when the place says more than the general one (a local project).
 */
export function LinkPicker({
  entity,
  linked,
  hint = LINKS_HINT
}: {
  entity: EntityRef
  linked: EntitySummary[]
  hint?: string
}): ReactElement {
  const [open, setOpen] = useState(false)
  const [text, setText] = useState('')
  const { items } = useEntitySearch(text, { enabled: open })
  const create = useApiMutation('links', 'create', { successMessage: 'Зв’язок додано' })
  const taken = new Set([refKey(entity), ...linked.map(refKey)])
  // Hide the record itself and what's already linked.
  const list = items.filter((i) => !taken.has(refKey(i)))
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <Tooltip>
        <TooltipTrigger asChild>
          <PopoverTrigger asChild>
            <Button variant="outline" size="xs">
              <Plus /> Зв’язати
            </Button>
          </PopoverTrigger>
        </TooltipTrigger>
        <TooltipContent className="max-w-64">{hint}</TooltipContent>
      </Tooltip>
      <PopoverContent className="w-96 rounded-2xl p-0" align="end">
        <Command shouldFilter={false}>
          <CommandInput placeholder="Знайти будь-що…" value={text} onValueChange={setText} />
          <CommandList label="Записи для зв’язку">
            {/* Before any search nothing is «not found»: say what to do instead. */}
            <CommandEmpty>
              {text.trim() ? 'Нічого не знайдено' : 'Почніть вводити назву запису'}
            </CommandEmpty>
            {list.length > 0 && (
              <CommandGroup heading={text.trim() ? 'Результати' : 'Нещодавні'}>
                {list.map((item) => (
                  <EntityOption
                    key={refKey(item)}
                    item={item}
                    onSelect={() => {
                      create.mutate({
                        fromType: entity.type,
                        fromId: entity.id,
                        toType: item.type,
                        toId: item.id
                      })
                      setOpen(false)
                      setText('')
                    }}
                  />
                ))}
              </CommandGroup>
            )}
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  )
}
