import { useRef, useState, type ReactElement } from 'react'
import { CircleCheck, CircleX } from 'lucide-react'
import type { Word } from '@shared/domain/english'
import { isGapAnswer, type GapCard } from '@shared/english-gaps'
import { Input } from '@/components/ui/input'
import { SpeakButton } from '../../speak-button'
import type { Pronounce } from '../../../hooks/use-pronounce'
import { cn } from '@/lib/utils'
import { Kbd } from '@/components/common/data/kbd'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Card } from '@/components/ui/card'

/**
 * A grammar card: the sentence with a gap (and its hint), the answer typed in, Enter checks. After that the gap is
 * filled — green when it matched, otherwise the right answer next to what was typed — and the rule is shown.
 */
export function GapReviewCard({
  rule,
  card,
  revealed,
  onReveal,
  pronounce
}: {
  rule: Word
  card: GapCard
  revealed: boolean
  onReveal: () => void
  pronounce: Pronounce
}): ReactElement {
  const [typed, setTyped] = useState('')
  const input = useRef<HTMLInputElement>(null)
  const right = isGapAnswer(card, typed)
  const reveal = (): void => {
    // Out of the field: the grade keys 1–4 don't work while typing.
    input.current?.blur()
    onReveal()
  }
  return (
    <Card className="min-h-85 items-center justify-center gap-4 rounded-3xl px-10 py-12 text-center ring-1 ring-foreground/8 wrap-anywhere">
      <Badge
        variant="soft"
        truncate
        className="max-w-full text-caption font-normal text-muted-foreground"
      >
        Граматика · {rule.term}
      </Badge>
      <div className="font-display max-w-2xl text-headline leading-snug">
        {card.before}
        {revealed ? (
          <span
            className={cn(
              'font-semibold underline underline-offset-6',
              right ? 'text-success' : 'text-foreground'
            )}
          >
            {card.answers[0]}
          </span>
        ) : (
          <span className="inline-block min-w-24 border-b-2 border-foreground/40 px-1 text-muted-foreground">
            {card.hint ? `(${card.hint})` : '\u00a0'}
          </span>
        )}
        {card.after}
      </div>
      {revealed ? (
        <div className="selectable flex max-w-xl animate-enter flex-col items-center gap-2.5">
          {typed.trim() && (
            <div
              className={cn(
                'flex items-center gap-1.5 text-body font-medium',
                right ? 'text-success' : 'text-destructive'
              )}
            >
              {right ? <CircleCheck className="size-4" /> : <CircleX className="size-4" />}
              {right ? 'Правильно' : `Ви написали: ${typed.trim()}`}
            </div>
          )}
          {card.answers.length > 1 && (
            <div className="text-caption text-muted-foreground">
              Також правильно: {card.answers.slice(1).join(', ')}
            </div>
          )}
          {rule.translation && (
            <div className="text-body whitespace-pre-line text-muted-foreground">
              {rule.translation}
            </div>
          )}
          <SpeakButton text={card.sentence} shortcut="R" pronounce={pronounce} />
        </div>
      ) : (
        <form
          className="mt-2 flex w-full max-w-sm flex-col items-center gap-2.5"
          onSubmit={(e) => {
            e.preventDefault()
            reveal()
          }}
        >
          <Input
            ref={input}
            autoFocus
            value={typed}
            maxLength={200}
            onChange={(e) => setTyped(e.target.value)}
            placeholder="Що пропущено?"
            aria-label="Відповідь"
            autoComplete="off"
            spellCheck={false}
            className="text-center"
          />
          <Button type="submit" variant="lime" size="lg">
            Перевірити
          </Button>
          <span className="flex items-center gap-1.5 text-caption text-muted-foreground">
            або <Kbd>Enter</Kbd>
          </span>
        </form>
      )}
    </Card>
  )
}
