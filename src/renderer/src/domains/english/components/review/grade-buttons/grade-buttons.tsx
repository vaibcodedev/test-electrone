import type { ReactElement } from 'react'
import type { ReviewGrade } from '@shared/domain/english'
import { cn } from '@/lib/utils'
import { Kbd } from '@/components/common/data/kbd'
import { Button } from '@/components/ui/button'
import { GRADES } from '../../../model/grades'

/**
 * The row's height in both states: the question line (1.3125rem: `text-body` at the inherited 1.5), the gap (0.5rem)
 * and the 4rem buttons. The page centres the card together with this row, so a row that grew on «Показати
 * відповідь» moved the card up; the hint stands in the same box instead (no hidden filler in the row).
 */
const ROW = 'flex min-h-[5.8125rem] flex-col'

/** Grade row after the answer is open; before that a hint of the same height (nothing jumps). */
export function GradeButtons({
  revealed,
  busy,
  onGrade,
  rule = false
}: {
  revealed: boolean
  busy: boolean
  onGrade: (g: ReviewGrade) => void
  /** A grammar card: the hint and the question speak of the gap, not of a translation. */
  rule?: boolean
}): ReactElement {
  if (!revealed)
    return (
      <div
        className={cn(
          ROW,
          'items-center justify-center text-center text-caption text-muted-foreground'
        )}
      >
        {rule
          ? 'Впишіть пропущене й натисніть Enter — тоді оцініть, наскільки легко далося'
          : 'Згадайте переклад, відкрийте відповідь і оцініть, наскільки легко він дався'}
      </div>
    )
  return (
    <div className={cn(ROW, 'animate-enter gap-2')}>
      <div className="text-center text-body font-medium">
        {rule ? 'Як далося правило?' : 'Як ви згадали переклад?'}
      </div>
      <div className="grid grid-cols-4 gap-2">
        {GRADES.map((g) => (
          <Button
            key={g.grade}
            variant="soft"
            disabled={busy}
            onClick={() => onGrade(g.grade)}
            className={cn('h-16 flex-col gap-1 rounded-2xl', g.hover)}
          >
            <span className={cn('text-lead font-semibold', g.text)}>{g.label}</span>
            <span className="flex items-center gap-1.5 text-meta font-normal text-muted-foreground">
              <Kbd className="h-4 min-w-4">{g.grade + 1}</Kbd>
              {g.hint}
            </span>
          </Button>
        ))}
      </div>
    </div>
  )
}
