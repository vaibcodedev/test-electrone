import { type ReactElement } from 'react'
import { ExtraPractice } from '../extra-practice'
import { BackToBank } from '../back-to-bank'

/** Nothing due today: practise ahead or go back. */
export function PracticeAllDone({
  busy,
  onExtra,
  onExit
}: {
  busy: boolean
  onExtra: (limit: number) => void
  onExit: () => void
}): ReactElement {
  return (
    <div className="flex animate-enter flex-col items-center text-center">
      <div className="font-display text-title">На сьогодні все повторено</div>
      <p className="mt-2 max-w-md text-body text-muted-foreground">
        Питання повернуться, коли настане їхній інтервал. Хочете більше — тренуйтеся наперед,
        розклад від цього не зсунеться.
      </p>
      <ExtraPractice busy={busy} onStart={onExtra} />
      <BackToBank onClick={onExit} />
    </div>
  )
}
