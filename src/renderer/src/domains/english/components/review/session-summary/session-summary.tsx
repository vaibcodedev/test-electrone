import type { ReactElement } from 'react'
import { PartyPopper } from 'lucide-react'
import { plural } from '@/lib/format/format'
import { cn } from '@/lib/utils'
import { Card } from '@/components/ui/card'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import type { GradeCounts } from '../../../hooks/use-review-session'
import { GRADES } from '../../../model/grades'

/** End of a session: how many words, answers per grade. */
export function SessionSummary({
  extra,
  uniqueTotal,
  done,
  results
}: {
  extra: boolean
  uniqueTotal: number
  done: number
  results: GradeCounts
}): ReactElement {
  return (
    <>
      <Avatar className="size-16">
        <AvatarFallback className="bg-lime text-lime-foreground">
          <PartyPopper className="size-7" />
        </AvatarFallback>
      </Avatar>
      <div className="font-display text-title mt-5">
        {extra ? 'Тренування завершено' : 'Сесію завершено'}
      </div>
      <p className="mt-2 text-body text-muted-foreground">
        {uniqueTotal} {plural(uniqueTotal, ['слово', 'слова', 'слів'])}, відповідей: {done}
      </p>
      <div className="stagger mt-6 grid w-full grid-cols-4 gap-2">
        {GRADES.map((g) => (
          <Card key={g.grade} className={cn('gap-1 rounded-2xl px-3 py-3', g.tile)}>
            <div className="font-display text-headline leading-none">{results[g.grade]}</div>
            <div className="text-caption">{g.label}</div>
          </Card>
        ))}
      </div>
    </>
  )
}
