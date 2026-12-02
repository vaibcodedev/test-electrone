import type { ReactElement } from 'react'
import { ENTITY_META, type EntityType } from '@shared/entity-types'
import { PREFIX_HELP, SEARCH_PREFIX } from '@/lib/platform/search-prefix'
import { Button } from '@/components/ui/button'

/** Always there (the list of prefixes aside): with a filter typed, «what else is there?» had no answer. */
export function PaletteFooter({
  type,
  onHelp
}: {
  type: EntityType | null
  onHelp: () => void
}): ReactElement {
  return (
    <div className="flex items-center gap-3 border-t px-4 py-2 text-caption text-muted-foreground">
      <p className="min-w-0 flex-1 truncate">
        {type
          ? `Шукаємо лише: ${ENTITY_META[type].plural}`
          : `Фільтр за типом: «${SEARCH_PREFIX.snippet}:» сніпети, «${SEARCH_PREFIX.note}:» нотатки`}
      </p>
      <Button variant="link" className="h-auto shrink-0 p-0 text-caption" onClick={onHelp}>
        Усі фільтри ({PREFIX_HELP})
      </Button>
    </div>
  )
}
