import { type ReactElement } from 'react'
import { type InterviewQuestion } from '@shared/domain/jobs'
import { fmtDateTime, fmtDay, easeLabel } from '@/lib/format/format'
import { SectionLabel } from '@/components/common/data/section-label'
import { StatCell } from '@/components/common/data/stat-tile'
import { daysWord } from '../../../model/labels'
import { isFresh } from '../../../model/review'

/** Spaced-repetition state; a question never practised gets one phrase — the tiles mean something after a review. */
export function ReviewStats({ question }: { question: InterviewQuestion }): ReactElement {
  const fresh = isFresh(question)
  return (
    <section className="flex flex-col gap-2">
      <SectionLabel>Повторення</SectionLabel>
      {fresh ? (
        <p className="text-body leading-relaxed text-muted-foreground">
          Ще не тренували — питання з’явиться в тренажері {fmtDay(question.dueAt)}.
        </p>
      ) : (
        <div className="grid grid-cols-2 gap-2">
          <StatCell
            label="Наступне повторення"
            value={fmtDay(question.dueAt) || '—'}
            hint={`Коли питання знову з’явиться в тренажері: ${fmtDateTime(question.dueAt)}.`}
          />
          <StatCell
            label="Пауза"
            value={
              question.intervalDays < 1 ? 'менше дня' : daysWord(Math.round(question.intervalDays))
            }
            hint="Скільки днів між повтореннями зараз. Відповіли — пауза росте, не змогли — знову коротка."
          />
          <StatCell
            label="Поспіль без помилок"
            value={String(question.repetitions)}
            hint="Скільки разів поспіль ви відповіли без помилки."
          />
          <StatCell
            label="Помилок"
            value={String(question.lapses)}
            hint="Скільки разів відповідь не вдалася і питання повернулося на початок."
          />
          <div className="col-span-2 grid">
            <StatCell
              label="Легкість"
              value={easeLabel(question.ease)}
              hint="Наскільки легко дається питання за вашими оцінками. Чим важче, тим частіше воно трапляється."
            />
          </div>
        </div>
      )}
    </section>
  )
}
