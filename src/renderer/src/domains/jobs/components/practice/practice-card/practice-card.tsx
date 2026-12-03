import { type ReactElement } from 'react'
import type { InterviewQuestion } from '@shared/domain/jobs'
import { Kbd } from '@/components/common/data/kbd'
import { Markdown } from '@/components/common/editor/markdown'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Card } from '@/components/ui/card'
import { cn } from '@/lib/utils'
import { LANG_LABEL, QUESTION_CATEGORY_LABEL } from '../../../model/labels'
import { type Grade } from '../../../hooks/use-practice-session'
import { GRADES } from '../../../model/grades'

/** The question card: answer out loud, reveal yours, grade with 1–4. */
export function PracticeCard({
  question,
  revealed,
  onReveal,
  grading,
  onGrade
}: {
  question: InterviewQuestion
  revealed: boolean
  onReveal: () => void
  grading: boolean
  onGrade: (g: Grade) => void
}): ReactElement {
  return (
    <div className="flex w-full max-w-3xl animate-enter flex-col gap-4">
      <Card
        onClick={onReveal}
        className={cn(
          // Long questions and answers wrap inside the card instead of running off it.
          'min-h-80 items-center justify-center gap-3 rounded-3xl px-10 py-10 text-center ring-1 ring-foreground/8 wrap-anywhere',
          !revealed && 'cursor-pointer'
        )}
      >
        <div className="flex flex-wrap justify-center gap-1.5">
          <Badge variant="soft" className="font-normal text-muted-foreground">
            {QUESTION_CATEGORY_LABEL[question.category]}
          </Badge>
          {question.topic && (
            <Badge variant="soft" className="font-normal text-muted-foreground">
              {question.topic}
            </Badge>
          )}
          <Badge variant="soft" className="font-normal text-muted-foreground">
            {LANG_LABEL[question.lang]}
          </Badge>
        </div>
        <div className="font-display max-w-2xl text-headline leading-tight text-balance">
          {question.question}
        </div>
        {revealed ? (
          <div className="selectable mt-2 w-full animate-enter text-left">
            {question.answer.trim() ? (
              <Markdown source={question.answer} className="rounded-2xl bg-card p-5" />
            ) : (
              <p className="text-center text-body text-muted-foreground">
                Відповіді поки немає — допишіть її в списку питань.
              </p>
            )}
          </div>
        ) : (
          <div className="mt-3 flex flex-col items-center gap-2.5">
            <p className="text-body text-muted-foreground">
              Дайте відповідь уголос, потім відкрийте свою.
            </p>
            <Button
              variant="lime"
              size="lg"
              onClick={(e) => {
                e.stopPropagation()
                onReveal()
              }}
            >
              Показати відповідь
            </Button>
            <span className="flex items-center gap-1.5 text-caption text-muted-foreground">
              або <Kbd>Пробіл</Kbd>
            </span>
          </div>
        )}
      </Card>
      {revealed ? (
        <div className="flex animate-enter flex-col gap-2">
          <div className="text-center text-body font-medium">Як вдалося відповісти?</div>
          <div className="grid grid-cols-4 gap-2">
            {GRADES.map((g) => (
              <Button
                key={g.grade}
                variant="soft"
                disabled={grading}
                onClick={() => onGrade(g.grade)}
                className="tile h-16 flex-col gap-1 rounded-2xl bg-surface"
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
      ) : (
        // Same height as the grade row, so nothing jumps when the answer opens.
        <div className="flex h-16 items-center justify-center gap-1.5 rounded-2xl border border-dashed border-foreground/12 text-caption text-muted-foreground">
          Після відповіді оцініть себе клавішами <Kbd>1</Kbd>–<Kbd>4</Kbd>
        </div>
      )}
    </div>
  )
}
