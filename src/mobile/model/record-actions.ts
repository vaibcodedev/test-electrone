/** What can be added from a record on the phone: a run of a template, a repayment of a debt, money for a plan. */
import { HandCoins, PiggyBank, Rocket, type LucideIcon } from 'lucide-react'
import type { PhoneSection, PhoneSnapshot } from '@shared/domain/phone'
import { addHref } from '../lib/route'

export interface RecordAction {
  label: string
  href: string
  icon: LucideIcon
}

export function recordActions(
  section: PhoneSection,
  key: string,
  snapshot: PhoneSnapshot
): RecordAction[] {
  const s = snapshot.sections
  switch (section) {
    case 'checklists': {
      const c = s.checklists?.find((x) => x.id === key)
      return c?.kind === 'template' && c.items.length
        ? [{ label: 'Запустити прогін', href: addHref('checklist.start', key), icon: Rocket }]
        : []
    }
    case 'debts': {
      const d = s.debts?.items.find((x) => x.id === key)
      return d && d.status !== 'closed'
        ? [{ label: 'Погашення', href: addHref('debt.repay', key), icon: HandCoins }]
        : []
    }
    case 'plans': {
      const p = s.plans?.items.find((x) => x.id === key)
      return p && p.kind !== 'payoff'
        ? [{ label: 'Відкласти', href: addHref('plan.contribute', key), icon: PiggyBank }]
        : []
    }
    default:
      return []
  }
}
