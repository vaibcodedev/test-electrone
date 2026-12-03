import type { ReactElement } from 'react'
import { ENTITY_META, type EntityType } from '@shared/entity-types'
import type { EntitySummary } from '@shared/domain/common'
import { ENTITY_ICON } from '@/app/navigation'
import { fmtRelative } from '@/lib/format/format'
import { CommandGroup, CommandItem, CommandShortcut } from '@/components/ui/command'
import { FavoriteMark } from '@/components/common/record/favorite-mark'
import { VALUE } from '../../model/palette'
import { PaletteRecordRow } from '../palette-record-row'

/** «Нещодавні» (of the filtered type, when a prefix is typed): the latest records, newest first. */
export function RecentGroup({
  recent,
  type,
  go
}: {
  recent: EntitySummary[]
  type: EntityType | null
  go: (route: string) => void
}): ReactElement {
  return (
    <CommandGroup heading={type ? `Нещодавні: ${ENTITY_META[type].plural}` : 'Нещодавні'}>
      {recent.map((r) => {
        const Icon = ENTITY_ICON[r.type]
        return (
          <PaletteRecordRow
            key={VALUE.recent(r)}
            record={r}
            onOpen={() => go(ENTITY_META[r.type].route(r.id))}
          >
            <CommandItem
              value={VALUE.recent(r)}
              onSelect={() => go(ENTITY_META[r.type].route(r.id))}
            >
              <Icon />
              <span className="flex min-w-0 flex-1 items-center gap-1.5">
                <span className="truncate" title={r.title}>
                  {r.title}
                </span>
                <FavoriteMark entity={r} />
              </span>
              <CommandShortcut className="tracking-normal">
                {ENTITY_META[r.type].label} · {fmtRelative(r.updatedAt)}
              </CommandShortcut>
            </CommandItem>
          </PaletteRecordRow>
        )
      })}
    </CommandGroup>
  )
}
