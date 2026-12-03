import type { ReactElement } from 'react'
import { plural } from '@/lib/format/format'
import { Button } from '@/components/ui/button'
import { ButtonGroup } from '@/components/ui/button-group'

/** Practice beyond the norm (doesn't shift the schedule) and the way back. */
export function PracticeMore({
  onStart,
  onMoreNew,
  newCount,
  onExit
}: {
  onStart: (limit: number) => void
  /** Offered while the dictionary still has new entries beyond today's goal. */
  onMoreNew: (limit: number) => void
  newCount: number
  onExit: () => void
}): ReactElement {
  return (
    <div className="mt-6 flex flex-col items-center gap-3">
      {newCount > 0 && (
        <>
          <span className="text-caption text-muted-foreground">
            Ціль на сьогодні виконано, а нових слів у словнику ще {newCount}
          </span>
          <Button variant="soft" onClick={() => onMoreNew(5)}>
            Ще {Math.min(5, newCount)} {plural(Math.min(5, newCount), ['нове', 'нові', 'нових'])}
          </Button>
        </>
      )}
      <span className="text-caption text-muted-foreground">
        Потренуватися понад норму — розклад повторень не збиватиметься
      </span>
      <ButtonGroup>
        <Button variant="soft" onClick={() => onStart(10)}>
          Ще 10
        </Button>
        <Button variant="soft" onClick={() => onStart(20)}>
          Ще 20
        </Button>
        <Button variant="soft" onClick={() => onStart(500)}>
          Усі
        </Button>
      </ButtonGroup>
      <Button variant="soft" onClick={onExit}>
        Повернутися до словника
      </Button>
    </div>
  )
}
