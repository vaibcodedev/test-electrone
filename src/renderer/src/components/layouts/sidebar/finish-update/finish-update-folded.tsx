import type { ReactElement } from 'react'
import { ListChecks } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { plateTitle } from './finish-update-model'

interface Props {
  pending: number
  onOpen: () => void
}

/** Folded sidebar: a round ink plate with one lime button; the count goes to its name and tooltip. */
export function FinishUpdateFolded({ pending, onOpen }: Props): ReactElement {
  return (
    <Card className="mx-auto grid size-10 place-items-center gap-0 rounded-full bg-ink p-0 text-ink-foreground">
      <Tooltip>
        <TooltipTrigger asChild>
          <Button
            variant="lime"
            size="icon-sm"
            className="rounded-full"
            aria-label={plateTitle(pending)}
            onClick={onOpen}
          >
            <ListChecks />
          </Button>
        </TooltipTrigger>
        <TooltipContent side="right">{plateTitle(pending)}</TooltipContent>
      </Tooltip>
    </Card>
  )
}
