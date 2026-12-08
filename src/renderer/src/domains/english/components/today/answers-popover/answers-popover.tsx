import { Fragment, useState, type ReactElement } from 'react'
import { ChartColumn } from 'lucide-react'
import type { EnglishStats } from '@shared/domain/english'
import { fmtPercent, plural } from '@/lib/format/format'
import { Segmented } from '@/components/common/form/segmented'
import { Button } from '@/components/ui/button'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { PERIOD_DAYS, type Period } from '../../../model/today'
import { AnswersChart } from '../answers-chart'

/**
 * «Графік» in the «Сьогодні» row: the week or month of answers with accuracy, on demand. A glance, not a part of the
 * header: in the panel it took a third of the header's height on every visit.
 */
export function AnswersPopover({ days }: { days: EnglishStats['days'] }): ReactElement {
  const [period, setPeriod] = useState<Period>('week')
  const shown = days.slice(-PERIOD_DAYS[period])
  const answers = shown.reduce((s, d) => s + d.answers, 0)
  const correct = shown.reduce((s, d) => s + d.correct, 0)
  const learned = shown.reduce((s, d) => s + d.newWords, 0)

  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button variant="soft">
          <ChartColumn /> Графік
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="flex w-md max-w-[calc(100vw-2rem)] flex-col gap-2">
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
            label="Період"
            value={period}
            onChange={setPeriod}
            options={[
              { value: 'week', label: 'Тиждень' },
              { value: 'month', label: 'Місяць' }
            ]}
          />
        </div>
        <AnswersChart data={shown} />
      </PopoverContent>
    </Popover>
  )
}
