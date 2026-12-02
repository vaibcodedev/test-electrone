import type { ReactElement } from 'react'
import type { Word } from '@shared/domain/english'
import { fmtDateTime, fmtDay, easeLabel, plural } from '@/lib/format/format'
import { SectionLabel } from '@/components/common/data/section-label'
import { StatCell } from '@/components/common/data/stat-tile'

/** Spaced-repetition facts; a word never reviewed has none yet, so it says when it comes up instead. */
export function Repetition({ word }: { word: Word }): ReactElement {
  return (
    <section className="flex flex-col gap-2">
      <SectionLabel>Повторення</SectionLabel>
      {!word.lastReviewedAt ? (
        <p className="text-body leading-relaxed text-muted-foreground">
          Ще не повторювали — {word.kind === 'rule' ? 'правило' : 'слово'} буде в тренуванні{' '}
          {fmtDay(word.dueAt)}.
        </p>
      ) : (
        <div className="grid grid-cols-2 gap-1.5">
          <StatCell
            label="Наступне"
            value={fmtDay(word.dueAt) || '—'}
            hint={`Коли слово знову з’явиться в тренуванні: ${fmtDateTime(word.dueAt)}.`}
          />
          <StatCell
            label="Інтервал"
            value={
              word.intervalDays < 1
                ? 'менше дня'
                : `${Math.round(word.intervalDays)} ${plural(Math.round(word.intervalDays), ['день', 'дні', 'днів'])}`
            }
            hint="Скільки днів між повтореннями зараз. Згадали — інтервал росте, забули — знову короткий."
          />
          <StatCell
            label="Поспіль"
            value={String(word.repetitions)}
            hint="Скільки разів поспіль ви згадали слово без помилки."
          />
          <StatCell
            label="Помилок"
            value={String(word.lapses)}
            hint="Скільки разів слово забулося й повернулося на початок."
          />
          <StatCell
            label="Дається"
            value={easeLabel(word.ease)}
            hint="Наскільки легко дається слово за вашими відповідями. Що важче, то частіше воно трапляється."
          />
          <StatCell
            label="Останній раз"
            value={fmtDay(word.lastReviewedAt)}
            hint="Коли ви востаннє повторювали це слово."
          />
        </div>
      )}
    </section>
  )
}
