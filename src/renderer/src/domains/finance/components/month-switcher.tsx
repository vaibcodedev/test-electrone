import type { ReactElement } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { ButtonGroup } from '@/components/ui/button-group'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { currentMonth, monthLabel, shiftMonth } from '@/lib/format/month'

/**
 * ← Листопад 2026 →; the middle button returns to the current month. Default height (h-9), as the
 * header buttons next to it: a shorter control made the title row, and FinanceNav under it, jump between tabs.
 */
export function MonthSwitcher({
  month,
  onChange
}: {
  month: string
  onChange: (month: string) => void
}): ReactElement {
  const isCurrent = month === currentMonth()
  const label = (
    <Button
      variant="soft"
      className="min-w-36 font-medium"
      onClick={() => onChange(currentMonth())}
      disabled={isCurrent}
    >
      {monthLabel(month)}
    </Button>
  )
  return (
    <ButtonGroup>
      <Tooltip>
        <TooltipTrigger asChild>
          <Button
            variant="soft"
            size="icon"
            aria-label="Попередній місяць"
            onClick={() => onChange(shiftMonth(month, -1))}
          >
            <ChevronLeft />
          </Button>
        </TooltipTrigger>
        <TooltipContent>Попередній місяць</TooltipContent>
      </Tooltip>
      {isCurrent ? (
        label
      ) : (
        <Tooltip>
          <TooltipTrigger asChild>{label}</TooltipTrigger>
          <TooltipContent>Повернутися до поточного місяця</TooltipContent>
        </Tooltip>
      )}
      <Tooltip>
        <TooltipTrigger asChild>
          <Button
            variant="soft"
            size="icon"
            aria-label="Наступний місяць"
            onClick={() => onChange(shiftMonth(month, 1))}
          >
            <ChevronRight />
          </Button>
        </TooltipTrigger>
        <TooltipContent>Наступний місяць</TooltipContent>
      </Tooltip>
    </ButtonGroup>
  )
}
