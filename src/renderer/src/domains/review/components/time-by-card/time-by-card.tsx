import type { ReactElement } from 'react'
import { useNavigate } from 'react-router'
import type { TimeByEntry } from '@shared/domain/time'
import { useFold } from '@/hooks/ui/use-fold'
import { fmtMinutes } from '@/lib/format/format'
import { CardEmptyText } from '@/components/common/feedback/card-empty-text'
import { FoldButton } from '@/components/common/data/fold-button'
import { ListCard } from '@/components/common/data/list-card'
import { Button } from '@/components/ui/button'
import { Progress } from '@/components/ui/progress'
import { timeByRoute } from '../../model/time-by'

/**
 * «Час за дошками й проєктами»: the week's timer and manual time by board, CRM project, local project, «Чек-листи»
 * and «Інше». Bars against the largest group, the time in words beside each; a name opens its place.
 */
export function TimeByCard({ timeBy }: { timeBy: TimeByEntry[] }): ReactElement {
  const navigate = useNavigate()
  const fold = useFold(timeBy)
  const top = timeBy[0]?.minutes ?? 0
  const total = timeBy.reduce((s, g) => s + g.minutes, 0)
  return (
    <ListCard
      title="Час за дошками й проєктами"
      className="col-span-12"
      action={
        total > 0 && (
          <span className="text-caption text-muted-foreground tabular-nums">
            Усього {fmtMinutes(total)}
          </span>
        )
      }
    >
      {timeBy.length ? (
        <div className="flex flex-col gap-2" data-time-by>
          <ul className="flex flex-col gap-2.5">
            {fold.shown.map((g) => {
              const route = timeByRoute(g.key)
              const time = fmtMinutes(g.minutes)
              return (
                <li
                  key={g.key}
                  className="grid grid-cols-[minmax(0,16rem)_1fr_auto] items-center gap-3"
                >
                  {route ? (
                    <Button
                      variant="link"
                      className="min-w-0 justify-start truncate text-body font-normal text-foreground"
                      onClick={() => navigate(route)}
                    >
                      <span className="truncate">{g.label}</span>
                    </Button>
                  ) : (
                    <span className="truncate text-body text-muted-foreground">{g.label}</span>
                  )}
                  <Progress value={g.minutes} max={top} aria-label={`${g.label}: ${time}`} />
                  <span className="text-caption text-muted-foreground tabular-nums">{time}</span>
                </li>
              )
            })}
          </ul>
          <FoldButton fold={fold} />
        </div>
      ) : (
        <CardEmptyText>
          Цього тижня час ще не засікали: таймер запускається на картці, у проєкті, на прогоні
          чек-листа чи в локальному проєкті.
        </CardEmptyText>
      )}
    </ListCard>
  )
}
