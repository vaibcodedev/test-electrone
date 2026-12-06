import { useMemo, useState, type ReactElement } from 'react'
import { Pin } from 'lucide-react'
import type { DashboardData } from '@shared/domain/system'
import { EntityRow } from '@/components/common/record/entity-link'
import { CardEmptyText } from '@/components/common/feedback/card-empty-text'
import { ListCard } from '@/components/common/data/list-card'
import { Button } from '@/components/ui/button'
import { presenceProps, usePresenceList } from '@/hooks/ui/use-presence-list'
import { LIST_LIMIT, pinKey } from '../../model/home-lists'

/** Records pinned to the home page (★ is the section's own order, not here); past seven the rest unfolds in place. */
export function PinnedCard({
  pinned,
  className
}: Pick<DashboardData, 'pinned'> & {
  /** Place on the home grid (gridRow). */
  className?: string
}): ReactElement {
  const [expanded, setExpanded] = useState(false)
  const all = pinned
  // Memoised (usePresenceList compares the array): «Ще N» unfolds the rest in place, «Згорнути» folds it away.
  const shown = useMemo(() => (expanded ? all : all.slice(0, LIST_LIMIT)), [expanded, all])
  const rows = usePresenceList(shown, pinKey)
  return (
    <ListCard title="Закріплено" className={className}>
      {all.length ? (
        <>
          <div className="-mx-2.5 flex flex-col">
            {rows.map((entry) => (
              <div key={entry.key} {...presenceProps(entry)}>
                <EntityRow
                  item={entry.item}
                  trailing={<Pin className="size-3 text-muted-foreground" />}
                />
              </div>
            ))}
          </div>
          {all.length > LIST_LIMIT && (
            <Button
              variant="subtle"
              size="xs"
              className="mt-2"
              onClick={() => setExpanded((v) => !v)}
            >
              {expanded ? 'Згорнути' : `Ще ${all.length - LIST_LIMIT}`}
            </Button>
          )}
        </>
      ) : (
        <CardEmptyText>Натисніть шпильку в будь-якому записі, щоб він з’явився тут.</CardEmptyText>
      )}
    </ListCard>
  )
}
