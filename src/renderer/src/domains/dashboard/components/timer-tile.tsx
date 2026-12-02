import { useEffect, useState, type ReactElement } from 'react'
import { useNavigate } from 'react-router'
import { ArrowRight, Pause } from 'lucide-react'
import type { ActiveTimer } from '@shared/domain/time'
import { useApiMutation } from '@/api/query'
import { useOpenEntity } from '@/components/common/record/use-open-entity'
import { fmtMinutes } from '@/lib/format/format'
import { cn } from '@/lib/utils'
import { CardEmptyText } from '@/components/common/feedback/card-empty-text'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'

/** «Час»: the running timer (lime, with «Зупинити») or the minutes tracked this week on any record. */
export function TimerTile({
  timer,
  weekMinutes,
  className
}: {
  timer: Pick<ActiveTimer, 'title' | 'startedAt' | 'entityType' | 'entityId'> | null
  weekMinutes: number
  className?: string
}): ReactElement {
  const stop = useApiMutation('timer', 'stop', { successMessage: 'Таймер зупинено' })
  const navigate = useNavigate()
  const open = useOpenEntity()
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    if (!timer) return
    const t = setInterval(() => setNow(Date.now()), 30_000)
    return () => clearInterval(t)
  }, [timer])
  const elapsed = timer ? Math.max(0, Math.floor((now - timer.startedAt) / 60_000)) : 0
  return (
    <Card className={cn('justify-between', timer && 'bg-lime text-lime-foreground', className)}>
      <CardHeader>
        <CardTitle className={cn(timer && 'text-lime-foreground')}>Час</CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col gap-3">
        {timer ? (
          <>
            <div>
              <div className="font-display text-stat leading-none tabular-nums">
                {fmtMinutes(elapsed)}
              </div>
              <Button
                variant="link"
                className="mt-1 text-caption font-normal text-lime-foreground/75"
                onClick={() => open({ type: timer.entityType, id: timer.entityId })}
              >
                {timer.title}
              </Button>
            </div>
            <Button
              disabled={stop.isPending}
              onClick={() => stop.mutate(undefined)}
              className="bg-lime-foreground text-lime hover:bg-lime-foreground/90"
            >
              <Pause /> Зупинити
            </Button>
          </>
        ) : weekMinutes === 0 ? (
          // A stat tile without data says so in words (§8), not with a big «0 хв».
          <>
            <CardEmptyText>
              Цього тижня час ще не засікали — таймер запускається на картці або в контракті.
            </CardEmptyText>
            <Button
              variant="subtle"
              size="xs"
              className="self-start"
              onClick={() => navigate('/clients')}
            >
              До контрактів <ArrowRight />
            </Button>
          </>
        ) : (
          <div>
            <div className="font-display text-stat leading-none">{fmtMinutes(weekMinutes)}</div>
            <div className="mt-1 text-caption text-muted-foreground">за цей тиждень</div>
          </div>
        )}
      </CardContent>
    </Card>
  )
}
