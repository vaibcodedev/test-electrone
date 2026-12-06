import type { ReactElement } from 'react'
import { useNavigate } from 'react-router'
import { ArrowUpRight } from 'lucide-react'
import type { EntityType } from '@shared/entity-types'
import { clickableProps } from '@/lib/platform/clickable'
import { ENTITY_ICON } from '@/app/navigation'
import { Card } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { SECTIONS } from '../../model/sections'

/** Section tiles: count + name, one neutral `tile` each. `counts` is undefined while the dashboard loads. */
export function SectionCards({
  counts
}: {
  counts: Partial<Record<EntityType, number>> | undefined
}): ReactElement {
  const navigate = useNavigate()
  return (
    // A row of the page grid: two a row on a narrow page, four from 36rem.
    <div className="stagger col-span-12 grid grid-cols-2 gap-3 @xl/page-grid:grid-cols-4">
      {SECTIONS.map((s) => {
        const Icon = ENTITY_ICON[s.type]
        const count = counts?.[s.type] ?? 0
        return (
          <Card
            key={s.type}
            {...clickableProps(() => navigate(s.path))}
            className="group tile h-31 justify-between gap-0 rounded-3xl p-4"
          >
            <span className="flex items-center justify-between">
              <span
                className="grid size-9 place-items-center rounded-xl"
                style={{
                  background: `color-mix(in oklab, ${s.color} 18%, transparent)`,
                  color: s.color
                }}
              >
                <Icon className="size-4" />
              </span>
              <ArrowUpRight className="size-4 opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100" />
            </span>
            <span>
              {!counts ? (
                <Skeleton className="h-7 w-10" />
              ) : count ? (
                <span className="font-display block text-headline leading-none tabular-nums">
                  {count}
                </span>
              ) : (
                // A tile without data says what belongs there (§8): six big «0» read as broken statistics, six
                // «поки порожньо» as a grey wall.
                <span className="flex h-7 items-end text-caption text-muted-foreground">
                  {s.hint}
                </span>
              )}
              <span className="mt-1 block truncate text-body font-semibold text-foreground">
                {s.label}
              </span>
            </span>
          </Card>
        )
      })}
    </div>
  )
}
