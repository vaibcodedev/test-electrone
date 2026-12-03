import type { ReactElement } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { ButtonGroup } from '@/components/ui/button-group'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { weekLabel } from '../../model/week'
import { IconAction } from '@/components/common/actions/icon-action'

/** «‹ 23–29 листопада ›»: the week on screen, the steps around it and the way back to the current one. */
export function WeekSwitcher({
  week,
  isCurrent,
  onShift,
  onToCurrent
}: {
  week: string
  isCurrent: boolean
  onShift: (days: number) => void
  onToCurrent: () => void
}): ReactElement {
  return (
    <ButtonGroup>
      <IconAction
        label="Попередній тиждень"
        shortcut="←"
        variant="soft"
        size="icon"
        onClick={() => onShift(-7)}
      >
        <ChevronLeft />
      </IconAction>
      {/* Children stay direct Buttons: ButtonGroup joins only its direct children. The current week is a
          plain label (the subtitle already says «Поточний тиждень»); a past week jumps back on click. */}
      {isCurrent ? (
        <Button variant="soft" asChild className="pointer-events-none min-w-36">
          <span>{weekLabel(week)}</span>
        </Button>
      ) : (
        <Tooltip>
          <TooltipTrigger asChild>
            <Button variant="soft" className="min-w-36" onClick={onToCurrent}>
              {weekLabel(week)}
            </Button>
          </TooltipTrigger>
          <TooltipContent>До поточного тижня · T</TooltipContent>
        </Tooltip>
      )}
      <IconAction
        label="Наступний тиждень"
        shortcut="→"
        variant="soft"
        size="icon"
        disabled={isCurrent}
        onClick={() => onShift(7)}
      >
        <ChevronRight />
      </IconAction>
    </ButtonGroup>
  )
}
