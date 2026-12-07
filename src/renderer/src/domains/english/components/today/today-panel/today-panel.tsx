import { Fragment, useState, type ReactElement } from 'react'
import { useNavigate } from 'react-router'
import { Brain, Flame } from 'lucide-react'
import type { EnglishStats } from '@shared/domain/english'
import { fmtPercent, plural } from '@/lib/format/format'
import { cn } from '@/lib/utils'
import { Segmented } from '@/components/common/form/segmented'
import { Button } from '@/components/ui/button'
import { PERIOD_DAYS, type Period, days } from '../../../model/today'
import { TodayRing } from '../today-ring'
import { AnswersChart } from '../answers-chart'
import { Total } from '../total'

/**
 * «Сьогодні» over the dictionary: the daily goal (ring, new and reviews), the streak, the week or month of answers
 * with accuracy, totals by stage, and the one way into the trainer — «Тренуватися».
 */
export function TodayPanel({ stats }: { stats: EnglishStats }): ReactElement {
  const navigate = useNavigate()
  const [period, setPeriod] = useState<Period>('week')
  const t = stats.today
  const done = t.newDone + t.reviewsDone
  const left = stats.due
  const shown = stats.days.slice(-PERIOD_DAYS[period])
  const answers = shown.reduce((s, d) => s + d.answers, 0)
  const correct = shown.reduce((s, d) => s + d.correct, 0)
  const learned = shown.reduce((s, d) => s + d.newWords, 0)
  const learning = stats.byStage.learning + stats.byStage.review

  return (
    <div className="@container">
      <div className="grid grid-cols-[minmax(0,1fr)] items-center gap-3 rounded-3xl bg-surface p-3 @3xl:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)_auto]">
        <div className="flex min-w-0 items-center gap-3 pl-1">
          <TodayRing done={done} total={done + left} />
          <div className="flex min-w-0 flex-col gap-0.5">
            <div className="text-lead font-medium">
              {/* Past the goal (it was lowered after studying), «12 з 10 нових» read like an error. */}
              Сьогодні:{' '}
              {t.newDone > t.newGoal
                ? `${t.newDone} ${plural(t.newDone, ['нове', 'нових', 'нових'])} (ціль — ${t.newGoal})`
                : `${t.newDone} з ${t.newGoal} ${plural(t.newGoal, ['нового', 'нових', 'нових'])}`}{' '}
              · {t.reviewsDone} {plural(t.reviewsDone, ['повторення', 'повторення', 'повторень'])}
            </div>
            <div className="text-caption text-muted-foreground">
              {left
                ? `Ще ${left} ${plural(left, ['картка', 'картки', 'карток'])} у тренуванні`
                : t.reviewsWaiting
                  ? 'Ліміт повторень на сьогодні вичерпано — решта чекає завтра'
                  : 'На сьогодні все — ціль виконано'}
            </div>
            <div
              className={cn(
                'flex items-center gap-1.5 text-caption',
                stats.streakDays ? 'text-foreground' : 'text-muted-foreground'
              )}
            >
              <Flame
                className={cn('size-4', stats.streakDays ? 'fill-warn-fill text-warn-fill' : '')}
                aria-hidden
              />
              {stats.streakDays
                ? `${days(stats.streakDays)} поспіль`
                : 'Потренуйтеся сьогодні, щоб почати серію'}
            </div>
          </div>
        </div>

        <div className="flex min-w-0 flex-col gap-1.5 rounded-2xl bg-card px-3 py-2">
          <div className="flex items-start justify-between gap-2">
            {/* Wraps between the parts (never inside one) instead of ending with «точність …». */}
            <span className="min-w-0 text-caption text-muted-foreground">
              {answers
                ? [
                    `${learned} ${plural(learned, ['нове', 'нових', 'нових'])}`,
                    `${answers} ${plural(answers, ['відповідь', 'відповіді', 'відповідей'])}`,
                    `точність ${fmtPercent(Math.round((correct / answers) * 1000) / 10)}`
                  ].map((part, i) => (
                    <Fragment key={part}>
                      {i > 0 && ' · '}
                      <span className="whitespace-nowrap">{part}</span>
                    </Fragment>
                  ))
                : period === 'week'
                  ? 'За тиждень ще не тренувалися'
                  : 'За місяць ще не тренувалися'}
            </span>
            <Segmented
              size="xs"
              value={period}
              onChange={setPeriod}
              options={[
                { value: 'week', label: 'Тиждень' },
                { value: 'month', label: 'Місяць' }
              ]}
            />
          </div>
          <AnswersChart data={shown} />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-x-5 gap-y-3 pr-1 @3xl:justify-end">
          <div className="flex gap-4">
            <Total
              label="вивчено"
              value={stats.byStage.mastered}
              hint="Інтервал повторення — від 30 днів: слово закріпилося."
            />
            <Total
              label="вчу"
              value={learning}
              hint="Уже в тренуванні: «Вчу» і «Повторюю» разом."
            />
            <Total label="нові" value={stats.byStage.new} hint="Ще жодного разу не тренувалися." />
          </div>
          {/* One way in: due reviews and new words of the goal, or — when the day is done — practice beyond it. */}
          <Button variant={left ? 'lime' : 'soft'} onClick={() => navigate('/english/review')}>
            <Brain /> Тренуватися
          </Button>
        </div>
      </div>
    </div>
  )
}
