import { type ReactElement } from 'react'
import { PartyPopper } from 'lucide-react'
import { Card } from '@/components/ui/card'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import { cn } from '@/lib/utils'
import { plural } from '@/lib/format/format'
import { type Grade } from '../../../hooks/use-practice-session'
import { GRADES } from '../../../model/grades'
import { ExtraPractice } from '../extra-practice'
import { BackToBank } from '../back-to-bank'

export function PracticeSummary({
  uniqueTotal,
  done,
  results,
  busy,
  onExtra,
  onExit
}: {
  uniqueTotal: number
  done: number
  results: Record<Grade, number>
  busy: boolean
  onExtra: (limit: number) => void
  onExit: () => void
}): ReactElement {
  return (
    <div className="flex w-full max-w-lg animate-enter flex-col items-center text-center">
      <Avatar className="size-16">
        <AvatarFallback className="bg-lime text-lime-foreground">
          <PartyPopper className="size-7" />
        </AvatarFallback>
      </Avatar>
      <div className="font-display mt-5 text-title">Тренування завершено</div>
      <p className="mt-2 text-body text-muted-foreground">
        {uniqueTotal} {plural(uniqueTotal, ['питання', 'питання', 'питань'])}, відповідей: {done}
      </p>
      <div className="stagger mt-6 grid w-full grid-cols-4 gap-2">
        {GRADES.map((g) => (
          <Card key={g.grade} className={cn('gap-1 rounded-2xl px-3 py-3', g.tile)}>
            <div className="font-display text-headline leading-none">{results[g.grade]}</div>
            <div className="text-caption">{g.label}</div>
          </Card>
        ))}
      </div>
      <ExtraPractice busy={busy} onStart={onExtra} />
      <BackToBank onClick={onExit} />
    </div>
  )
}
