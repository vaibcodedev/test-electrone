import type { ReactElement } from 'react'
import { useNavigate } from 'react-router'
import { ArrowRight } from 'lucide-react'
import { ENTITY_META } from '@shared/entity-types'
import { cn } from '@/lib/utils'
import { CardEmptyText } from '@/components/common/feedback/card-empty-text'
import { Button } from '@/components/ui/button'
import { Card, CardAction, CardContent, CardHeader, CardTitle } from '@/components/ui/card'

/** «Слово дня» with today's session (new words and reviews together) as a transition. */
export function EnglishTile({
  due,
  word,
  className
}: {
  /** Cards of today's session: reviews and new words alike (EnglishStore.dueCount). */
  due: number
  word: { id: string; term: string; translation: string } | null
  className?: string
}): ReactElement {
  const navigate = useNavigate()
  return (
    <Card className={cn('justify-between', className)}>
      <CardHeader>
        <CardTitle>Слово дня</CardTitle>
        {due > 0 && (
          <CardAction>
            <Button variant="subtle" size="xs" onClick={() => navigate('/english/review')}>
              {due} на сьогодні <ArrowRight />
            </Button>
          </CardAction>
        )}
      </CardHeader>
      <CardContent>
        {word ? (
          <Button
            variant="link"
            // max-w-full + wrap-anywhere: a long word or phrase wraps inside the tile instead of widening the page.
            className="max-w-full flex-col items-start gap-1 text-left whitespace-normal wrap-anywhere no-underline"
            onClick={() => navigate(ENTITY_META.word.route(word.id))}
          >
            <span className="line-clamp-2 max-w-full font-display text-headline leading-tight wrap-anywhere">
              {word.term}
            </span>
            <span className="line-clamp-3 max-w-full text-body font-normal wrap-anywhere text-muted-foreground">
              {word.translation}
            </span>
          </Button>
        ) : (
          <CardEmptyText>Додайте слова з робочого листування — тут щодня буде одне.</CardEmptyText>
        )}
      </CardContent>
    </Card>
  )
}
