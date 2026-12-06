import type { ReactElement } from 'react'
import { useNavigate } from 'react-router'
import { ArrowRight } from 'lucide-react'
import { ENTITY_META } from '@shared/entity-types'
import { cn } from '@/lib/utils'
import { CardEmptyText } from '@/components/common/feedback/card-empty-text'
import { Button } from '@/components/ui/button'
import { Card, CardAction, CardContent, CardHeader, CardTitle } from '@/components/ui/card'

/** «Слово дня» with the review queue as a transition. */
export function EnglishTile({
  due,
  word,
  className
}: {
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
              {due} на повторення <ArrowRight />
            </Button>
          </CardAction>
        )}
      </CardHeader>
      <CardContent>
        {word ? (
          <Button
            variant="link"
            className="max-w-full flex-col items-start gap-1 text-left whitespace-normal wrap-anywhere no-underline"
            onClick={() => navigate(ENTITY_META.word.route(word.id))}
          >
            <span className="font-display text-headline leading-tight">{word.term}</span>
            <span className="text-body font-normal text-muted-foreground">{word.translation}</span>
          </Button>
        ) : (
          <CardEmptyText>Додайте слова з робочого листування — тут щодня буде одне.</CardEmptyText>
        )}
      </CardContent>
    </Card>
  )
}
