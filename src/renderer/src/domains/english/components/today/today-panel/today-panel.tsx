import type { ReactElement } from 'react'
import { useNavigate } from 'react-router'
import { Brain, Flame } from 'lucide-react'
import type { EnglishStats } from '@shared/domain/english'
import { fmtDay, plural } from '@/lib/format/format'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { days } from '../../../model/today'
import { TodayRing } from '../today-ring'
import { AnswersPopover } from '../answers-popover'
import { Total } from '../total'

/** What is left of today's session, and when the next one comes once it is done. */
function leftText(stats: EnglishStats): string {
  const left = stats.due
  if (left) return `Ще ${left} ${plural(left, ['картка', 'картки', 'карток'])} у тренуванні`
  if (stats.today.reviewsWaiting)
    return 'Ліміт повторень на сьогодні вичерпано — решта чекає завтра'
  return stats.nextDueAt
    ? `На сьогодні все — наступне повторення ${fmtDay(stats.nextDueAt)}`
    : 'На сьогодні все — ціль виконано'
}

/**
 * «Сьогодні» over the dictionary, one low row: the daily goal (ring, new and reviews) with what is left and the
 * streak, totals by stage, «Графік» (the answers, on demand) and the one way into the trainer — «Тренуватися».
 * In a narrow page the totals and buttons go under the goal instead of squeezing it.
 */
export function TodayPanel({ stats }: { stats: EnglishStats }): ReactElement {
  const navigate = useNavigate()
  const t = stats.today
  const done = t.newDone + t.reviewsDone
  const left = stats.due
  const learning = stats.byStage.learning + stats.byStage.review

  return (
    <div className="flex flex-wrap items-center gap-x-6 gap-y-3 rounded-3xl bg-surface py-2.5 pr-2.5 pl-3">
      <div className="flex min-w-0 flex-[1_1_20rem] items-center gap-3">
        <TodayRing done={done} total={done + left} />
        <div className="flex min-w-0 flex-col">
          <div className="text-body font-medium">
            {/* Past the goal (it was lowered after studying), «12 з 10 нових» read like an error. */}
            Сьогодні:{' '}
            {t.newDone > t.newGoal
              ? `${t.newDone} ${plural(t.newDone, ['нове', 'нових', 'нових'])} (ціль — ${t.newGoal})`
              : `${t.newDone} з ${t.newGoal} ${plural(t.newGoal, ['нового', 'нових', 'нових'])}`}{' '}
            {/* A narrow page wraps before «N повторень», not inside it. */}·{' '}
            <span className="whitespace-nowrap">
              {t.reviewsDone} {plural(t.reviewsDone, ['повторення', 'повторення', 'повторень'])}
            </span>
          </div>
          {/* Wraps between the two facts, never inside the streak. */}
          <div className="flex flex-wrap items-center gap-x-3 text-caption text-muted-foreground">
            <span>{leftText(stats)}</span>
            <span
              className={cn(
                'flex items-center gap-1 whitespace-nowrap',
                stats.streakDays && 'text-foreground'
              )}
            >
              <Flame
                className={cn('size-4', stats.streakDays && 'fill-warn-fill text-warn-fill')}
                aria-hidden
              />
              {stats.streakDays
                ? `${days(stats.streakDays)} поспіль`
                : 'Потренуйтеся сьогодні, щоб почати серію'}
            </span>
          </div>
        </div>
      </div>

      <div className="ml-auto flex flex-wrap items-center justify-end gap-x-5 gap-y-2">
        <div className="flex gap-4">
          <Total
            label="вивчено"
            value={stats.byStage.mastered}
            hint="Інтервал повторення — від 30 днів: слово закріпилося."
          />
          <Total label="вчу" value={learning} hint="Уже в тренуванні: «Вчу» і «Повторюю» разом." />
          <Total label="нові" value={stats.byStage.new} hint="Ще жодного разу не тренувалися." />
        </div>
        <div className="flex items-center gap-2">
          <AnswersPopover days={stats.days} />
          {/* One way in: due reviews and new words of the goal, or — when the day is done — practice beyond it. */}
          <Button variant={left ? 'lime' : 'soft'} onClick={() => navigate('/english/review')}>
            <Brain /> Тренуватися
          </Button>
        </div>
      </div>
    </div>
  )
}
