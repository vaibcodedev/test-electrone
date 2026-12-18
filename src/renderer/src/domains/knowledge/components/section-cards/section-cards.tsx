import type { ReactElement } from 'react'
import { useNavigate } from 'react-router'
import type { EntityType } from '@shared/entity-types'
import { clickableProps } from '@/lib/platform/clickable'
import { ENTITY_ICON } from '@/app/navigation'
import { Card } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { SECTIONS } from '../../model/sections'

/** Section tiles: icon, name and the count at the right, one low neutral `tile` each (72px). `counts` is undefined while the dashboard loads. */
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
            className="group tile h-18 flex-row items-center gap-3 rounded-2xl px-3 py-0"
          >
            <span
              className="grid size-10 shrink-0 place-items-center rounded-xl"
              style={{
                background: `color-mix(in oklab, ${s.color} 18%, transparent)`,
                color: s.color
              }}
            >
              <Icon className="size-4" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-body font-semibold text-foreground">
                {s.label}
              </span>
              {/* A section without data says what belongs there (§8): big «0» read as broken statistics. */}
              {counts && !count && (
                <span className="block truncate text-caption text-muted-foreground">{s.hint}</span>
              )}
            </span>
            {!counts ? (
              <Skeleton className="h-6 w-8 shrink-0" />
            ) : (
              count > 0 && (
                <span className="font-display shrink-0 text-headline leading-none tabular-nums">
                  {count}
                </span>
              )
            )}
          </Card>
        )
      })}
    </div>
  )
}
