import type { ReactElement } from 'react'
import { ENTITY_META, type EntityType } from '@shared/entity-types'
import { ENTITY_ICON } from '@/app/navigation'
import { SEARCH_PREFIX, withPrefix } from '@/lib/platform/search-prefix'
import { CommandGroup, CommandItem, CommandShortcut } from '@/components/ui/command'
import { VALUE } from '../../model/palette'

/** «Фільтр за типом»: the prefixes the text could become; a pick rewrites the query. */
export function SuggestGroup({
  suggestions,
  onPick
}: {
  suggestions: EntityType[]
  onPick: (text: string) => void
}): ReactElement | null {
  if (!suggestions.length) return null
  return (
    <CommandGroup heading="Фільтр за типом">
      {suggestions.map((t) => {
        const Icon = ENTITY_ICON[t]
        return (
          <CommandItem key={t} value={VALUE.prefix(t)} onSelect={() => onPick(withPrefix(t))}>
            <Icon />
            <span className="min-w-0 flex-1 truncate">Шукати лише: {ENTITY_META[t].plural}</span>
            <CommandShortcut className="tracking-normal">{SEARCH_PREFIX[t]}:</CommandShortcut>
          </CommandItem>
        )
      })}
    </CommandGroup>
  )
}
