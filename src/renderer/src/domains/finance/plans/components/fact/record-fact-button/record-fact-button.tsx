import type { ReactElement } from 'react'
import { ArrowDownLeft, ChevronDown, PiggyBank } from 'lucide-react'
import type { PlanDebt } from '@shared/domain/plans'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuTrigger
} from '@/components/ui/dropdown-menu'
import { money } from '../../../model/labels'

/**
 * What records the plan's fact: «Відкласти» for saving; «Внести платіж» for a payoff plan — straight into its one debt,
 * or a menu of its debts. Nothing for a payoff plan without debts.
 */
export function RecordFactButton({
  payoff,
  debts,
  onSave,
  onPay
}: {
  payoff: boolean
  debts: Pick<PlanDebt, 'id' | 'title' | 'balance' | 'currency'>[]
  onSave: () => void
  onPay: (debtId: string) => void
}): ReactElement | null {
  if (!payoff)
    return (
      <Button variant="soft" size="sm" onClick={onSave}>
        <PiggyBank /> Відкласти
      </Button>
    )
  if (debts.length === 1)
    return (
      <Button variant="soft" size="sm" onClick={() => onPay(debts[0].id)}>
        <ArrowDownLeft /> Внести платіж
      </Button>
    )
  if (!debts.length) return null
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="soft" size="sm">
          <ArrowDownLeft /> Внести платіж <ChevronDown />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start">
        <DropdownMenuGroup>
          {debts.map((d) => (
            <DropdownMenuItem key={d.id} onSelect={() => onPay(d.id)}>
              <span className="min-w-0 flex-1 truncate">{d.title}</span>
              <span className="text-caption text-muted-foreground tabular-nums">
                {money(d.balance, d.currency)}
              </span>
            </DropdownMenuItem>
          ))}
        </DropdownMenuGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
