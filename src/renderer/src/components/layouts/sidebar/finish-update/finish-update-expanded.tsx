import type { ReactElement } from 'react'
import { ListChecks } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { plateHint, plateTitle } from './finish-update-model'

interface Props {
  pending: number
  onOpen: () => void
}

/** Full plate, built like the update plate: an ink card, one lime button. */
export function FinishUpdateExpanded({ pending, onOpen }: Props): ReactElement {
  return (
    <Card className="mx-2 gap-3 rounded-[22px] bg-ink p-3 text-ink-foreground" role="status">
      <div className="flex items-center gap-2.5">
        <span className="grid size-8 shrink-0 place-items-center rounded-full bg-ink-foreground/10 text-ink-accent">
          <ListChecks className="size-4" />
        </span>
        <div className="min-w-0 flex-1">
          <div className="truncate text-caption font-semibold">{plateTitle(pending)}</div>
          <div className="truncate text-meta text-ink-muted">{plateHint(pending)}</div>
        </div>
      </div>
      <Button variant="lime" size="sm" className="w-full" onClick={onOpen}>
        <ListChecks /> Що зробити
      </Button>
    </Card>
  )
}
