import type { ReactElement } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { ButtonGroup } from '@/components/ui/button-group'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'

/**
 * «‹ | Сьогодні | ›»: steps a calendar period back and forth and returns to today. `withKeys` names the page's own
 * shortcuts (← T →) in the labels and tooltips — only where the page binds them.
 */
export function PeriodNav({
  onPrev,
  onToday,
  onNext,
  withKeys
}: {
  onPrev: () => void
  onToday: () => void
  onNext: () => void
  withKeys?: boolean
}): ReactElement {
  return (
    <ButtonGroup>
      <Tooltip>
        <TooltipTrigger asChild>
          <Button
            variant="soft"
            size="icon-sm"
            onClick={onPrev}
            aria-label={withKeys ? 'Назад (←)' : 'Назад'}
          >
            <ChevronLeft />
          </Button>
        </TooltipTrigger>
        <TooltipContent>{withKeys ? 'Назад · ←' : 'Назад'}</TooltipContent>
      </Tooltip>
      <Tooltip>
        <TooltipTrigger asChild>
          <Button variant="soft" size="sm" onClick={onToday}>
            Сьогодні
          </Button>
        </TooltipTrigger>
        <TooltipContent>{withKeys ? 'До сьогодні · T' : 'До сьогодні'}</TooltipContent>
      </Tooltip>
      <Tooltip>
        <TooltipTrigger asChild>
          <Button
            variant="soft"
            size="icon-sm"
            onClick={onNext}
            aria-label={withKeys ? 'Вперед (→)' : 'Вперед'}
          >
            <ChevronRight />
          </Button>
        </TooltipTrigger>
        <TooltipContent>{withKeys ? 'Вперед · →' : 'Вперед'}</TooltipContent>
      </Tooltip>
    </ButtonGroup>
  )
}
