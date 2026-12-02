import { type ReactElement } from 'react'
import { Button } from '@/components/ui/button'

/** «Тренуватися далі»: more questions ahead of schedule (soonest due and weakest first). */
export function ExtraPractice({
  busy,
  onStart
}: {
  busy: boolean
  onStart: (limit: number) => void
}): ReactElement {
  return (
    <div className="mt-6 flex flex-col items-center gap-2">
      <span className="text-caption text-muted-foreground">Тренуватися далі</span>
      <div className="flex gap-2">
        <Button variant="soft" disabled={busy} onClick={() => onStart(10)}>
          Ще 10
        </Button>
        <Button variant="soft" disabled={busy} onClick={() => onStart(20)}>
          Ще 20
        </Button>
        <Button variant="soft" disabled={busy} onClick={() => onStart(500)}>
          Усі
        </Button>
      </div>
    </div>
  )
}
