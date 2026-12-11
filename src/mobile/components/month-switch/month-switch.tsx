import type { ReactElement } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { monthLabel } from '@/lib/format/month'
import { Button } from '@/components/ui/button'
import { ButtonGroup } from '@/components/ui/button-group'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'

/**
 * Vault's `MonthSwitcher` («‹ Грудень 2026 ›») within the months the phone's copy has: the arrows stop at its first
 * and last month, the middle button goes back to the newest one.
 */
export function MonthSwitch({
  value,
  months,
  onChange
}: {
  value: string
  /** Newest first. */
  months: string[]
  onChange: (month: string) => void
}): ReactElement {
  const at = months.indexOf(value)
  const newest = at <= 0
  return (
    <ButtonGroup className="w-full">
      <Tooltip>
        <TooltipTrigger asChild>
          <Button
            variant="soft"
            size="icon-lg"
            aria-label="Попередній місяць"
            disabled={at < 0 || at >= months.length - 1}
            onClick={() => onChange(months[at + 1])}
          >
            <ChevronLeft />
          </Button>
        </TooltipTrigger>
        <TooltipContent>Попередній місяць</TooltipContent>
      </Tooltip>
      <Button
        variant="soft"
        size="lg"
        className="min-w-0 flex-1 font-medium"
        disabled={newest}
        aria-label={newest ? undefined : `${monthLabel(value)}: повернутися до останнього місяця`}
        onClick={() => onChange(months[0])}
      >
        <span className="truncate">{monthLabel(value)}</span>
      </Button>
      <Tooltip>
        <TooltipTrigger asChild>
          <Button
            variant="soft"
            size="icon-lg"
            aria-label="Наступний місяць"
            disabled={newest}
            onClick={() => onChange(months[at - 1])}
          >
            <ChevronRight />
          </Button>
        </TooltipTrigger>
        <TooltipContent>Наступний місяць</TooltipContent>
      </Tooltip>
    </ButtonGroup>
  )
}
