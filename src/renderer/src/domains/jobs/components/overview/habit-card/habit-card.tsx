import { type ReactElement } from 'react'
import type { DailyBoard } from '@shared/domain/jobs'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { DailyHeatmap } from '../daily-heatmap'

/** Heatmap of the last four weeks of the board habit. */
export function HabitCard({
  today,
  className
}: {
  today: DailyBoard[]
  /** Place on the overview grid (gridRow). */
  className?: string
}): ReactElement {
  return (
    <Card className={className}>
      <CardHeader>
        <CardTitle>Останні 4 тижні</CardTitle>
        <CardDescription>
          Відгук зараховується сам; позначка закриває день, якщо підхожих вакансій не було.
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-1 flex-col">
        <DailyHeatmap boards={today} />
      </CardContent>
    </Card>
  )
}
