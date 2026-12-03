import type { ReactElement } from 'react'
import { ENTITY_META } from '@shared/entity-types'
import type { EntitySummary } from '@shared/domain/common'
import { ENTITY_ICON } from '@/app/navigation'
import { CommandGroup, CommandItem, CommandShortcut } from '@/components/ui/command'
import { VALUE } from '../../model/palette'
import { PaletteRecordRow } from '../palette-record-row'

/** «Обране» while nothing is typed: the first favourites. */
export function FavoritesGroup({
  favs,
  go
}: {
  favs: EntitySummary[]
  go: (route: string) => void
}): ReactElement {
  return (
    <CommandGroup heading="Обране">
      {favs.map((r) => {
        const Icon = ENTITY_ICON[r.type]
        return (
          <PaletteRecordRow
            key={VALUE.fav(r)}
            record={r}
            onOpen={() => go(ENTITY_META[r.type].route(r.id))}
          >
            <CommandItem value={VALUE.fav(r)} onSelect={() => go(ENTITY_META[r.type].route(r.id))}>
              <Icon />
              <span className="min-w-0 flex-1 truncate" title={r.title}>
                {r.title}
              </span>
              <CommandShortcut className="tracking-normal">
                {ENTITY_META[r.type].label}
              </CommandShortcut>
            </CommandItem>
          </PaletteRecordRow>
        )
      })}
    </CommandGroup>
  )
}
