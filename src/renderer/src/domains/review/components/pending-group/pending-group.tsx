import type { ReactElement } from 'react'
import { useNavigate } from 'react-router'
import type { WeekSnapshot } from '@shared/domain/review'
import { EntityRow } from '@/components/common/record/entity-link'
import { FoldButton } from '@/components/common/data/fold-button'
import { Badge } from '@/components/ui/badge'
import { useFold } from '@/hooks/ui/use-fold'

/**
 * Rows of a group before «Показати ще»: fewer than a side list's, for «Висить» stacks several groups in one column of a
 * three-column row, and the neighbours stretch to its height as empty slabs.
 */
const PENDING_FIRST = 3

/** One group of «Висить»: the first rows, the rest behind «Показати ще» — a long group must not stretch the page. */
export function PendingGroup({ group }: { group: WeekSnapshot['pending'][number] }): ReactElement {
  const navigate = useNavigate()
  const fold = useFold(group.items, PENDING_FIRST)
  return (
    <section className="flex flex-col gap-1">
      <h3 className="flex items-center gap-2 text-caption font-semibold text-muted-foreground">
        {group.title}
        <Badge variant="soft">{group.items.length}</Badge>
      </h3>
      <div className="-mx-2.5 flex flex-col">
        {fold.shown.map((i) => {
          // main gives a route to rows that open a page instead of a record (subscriptions).
          const route = i.route
          return (
            <EntityRow
              key={`${i.type}:${i.id}`}
              item={i}
              kind={i.kind}
              onOpen={route ? () => navigate(route) : undefined}
              // A page, not a record: no record menu (it would act on an event that doesn't exist).
              menu={route ? false : undefined}
            />
          )
        })}
      </div>
      <FoldButton fold={fold} />
    </section>
  )
}
