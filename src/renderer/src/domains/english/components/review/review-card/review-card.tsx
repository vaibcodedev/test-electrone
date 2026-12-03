import type { ReactElement } from 'react'
import type { Word } from '@shared/domain/english'
import { SpeakButton } from '../../speak-button'
import type { Pronounce } from '../../../hooks/use-pronounce'
import { cn } from '@/lib/utils'
import { Kbd } from '@/components/common/data/kbd'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Card } from '@/components/ui/card'

/** The flashcard: the term first, translation and example after «Показати відповідь» (or Space). */
export function ReviewCard({
  word,
  revealed,
  onReveal,
  pronounce
}: {
  word: Word
  revealed: boolean
  onReveal: () => void
  pronounce: Pronounce
}): ReactElement {
  return (
    <Card
      onClick={onReveal}
      className={cn(
        // Long words and sentences wrap inside the card instead of running off it.
        'min-h-85 items-center justify-center gap-3 rounded-3xl px-10 py-12 text-center ring-1 ring-foreground/8 wrap-anywhere',
        !revealed && 'cursor-pointer'
      )}
    >
      {word.context && (
        <Badge
          variant="soft"
          truncate
          className="max-w-full text-caption font-normal text-muted-foreground"
        >
          {word.context}
        </Badge>
      )}
      <div className="flex max-w-full items-center gap-2">
        <div className="font-display min-w-0 text-display">{word.term}</div>
        {word.kind !== 'rule' && (
          <SpeakButton text={word.term} shortcut="R" pronounce={pronounce} />
        )}
      </div>
      {word.transcription && (
        <div className="text-lead text-muted-foreground">{word.transcription}</div>
      )}
      {revealed ? (
        <div className="selectable mt-3 flex max-w-xl animate-enter flex-col items-center gap-2.5">
          <div className="text-stat-sm font-medium">{word.translation || '—'}</div>
          {word.example && (
            <div className="text-lead text-foreground/85 italic">«{word.example}»</div>
          )}
          {word.exampleTranslation && (
            <div className="text-body text-muted-foreground">{word.exampleTranslation}</div>
          )}
        </div>
      ) : (
        <div className="mt-5 flex flex-col items-center gap-2.5">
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
  )
}
