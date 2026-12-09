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
 * The block under the sentence — the form before the answer, the verdict after it — in the same box (the form is
 * ~120px tall): the card keeps its height on reveal, so the page, which centres it with the grade row, doesn't move it.
 */
const LOWER = 'mt-2 flex min-h-32 flex-col'

/** Characters of the display face are narrower than the `0` that `ch` measures: ~0.9 of it, at least 6. */
const gapWidth = (answer: string): number => Math.max(6, Math.round(answer.length * 0.9))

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
          // As wide as the answer will be, at most 60% of the line (`min-width` beats `max-width`, so the cap is in the
          // value): the open answer takes this very place, so the sentence doesn't rewrap on reveal.
          <span
            className="inline-block max-w-full border-b-2 border-foreground/40 px-1 text-muted-foreground"
            style={{ minWidth: `min(${gapWidth(card.answers[0])}ch, 60%)` }}
          >
            {card.hint ? `(${card.hint})` : '\u00a0'}
          </span>
        )}
        {card.after}
      </div>
      {revealed ? (
        <div className={cn(LOWER, 'selectable max-w-xl animate-enter items-center gap-2.5')}>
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
          className={cn(LOWER, 'w-full max-w-sm items-center gap-2.5')}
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
