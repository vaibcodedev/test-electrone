import type { ReactElement } from 'react'
import { ENTITY_META, type EntityType } from '@shared/entity-types'
import type { SearchHit } from '@shared/domain/system'
import { ENTITY_ICON } from '@/app/navigation'
import { CommandGroup, CommandItem } from '@/components/ui/command'
import { FavoriteMark } from '@/components/common/record/favorite-mark'
import { VALUE } from '../../model/palette'
import { PaletteRecordRow } from '../palette-record-row'
import { Snippet } from '../snippet'

/** Search results, a group per record type, each with its matching snippet. */
export function HitGroups({
  grouped,
  go
}: {
  grouped: [EntityType, SearchHit[]][]
  go: (route: string) => void
}): ReactElement {
  return (
    <>
      {grouped.map(([type, list]) => {
        const Icon = ENTITY_ICON[type]
        return (
          <CommandGroup key={type} heading={ENTITY_META[type].plural}>
            {list.map((h, i) => (
              <PaletteRecordRow
                key={VALUE.hit(h)}
                record={h}
                onOpen={() => go(ENTITY_META[h.type].route(h.id))}
              >
                {/* New results fade in one after another; results that stay between keystrokes don't re-animate. */}
                <CommandItem
                  value={VALUE.hit(h)}
                  onSelect={() => go(ENTITY_META[h.type].route(h.id))}
                  className="animate-enter"
                  style={{ animationDelay: `${Math.min(i, 8) * 25}ms` }}
                >
                  <Icon />
                  <div className="min-w-0 flex-1">
                    <div className="flex min-w-0 items-center gap-1.5">
                      <span className="truncate font-medium" title={h.title}>
                        {h.title}
                      </span>
                      <FavoriteMark entity={h} />
                    </div>
                    {h.snippet && (
                      <div className="truncate text-caption text-muted-foreground">
                        <Snippet text={h.snippet} />
                      </div>
                    )}
                  </div>
                </CommandItem>
              </PaletteRecordRow>
            ))}
          </CommandGroup>
        )
      })}
    </>
  )
}
