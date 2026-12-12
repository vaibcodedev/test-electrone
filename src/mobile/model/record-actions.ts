/**
 * What can be done with a record on the phone: add from it (a run of a template, a repayment of a debt, money for a
 * plan, «Отримано» for a regular income of a month, «Оплачено» for a regular payment) and «Редагувати».
 */
import {
  BadgeCheck,
  HandCoins,
  PencilLine,
  PiggyBank,
  Rocket,
  WalletCards,
  type LucideIcon
} from 'lucide-react'
import type { PhoneSection, PhoneSnapshot } from '@shared/domain/phone'
import { addHref } from '../lib/route'
import { editTarget } from './edits'
import { INCOME_PREFIX, parseKey, PAYMENT_PREFIX, unpaidOf, waitingOf } from './regular'

export interface RecordAction {
  label: string
  href: string
  icon: LucideIcon
  /** «Редагувати» is the quieter one: adding from the record stays the screen's accent. */
  quiet?: boolean
}

export function recordActions(
  section: PhoneSection,
  key: string,
  snapshot: PhoneSnapshot
): RecordAction[] {
  const edit = editTarget(section, key, snapshot)
  return [
    ...addActions(section, key, snapshot),
    ...(edit
      ? [{ label: 'Редагувати', href: addHref(edit.op, edit.id), icon: PencilLine, quiet: true }]
      : [])
  ]
}

function addActions(section: PhoneSection, key: string, snapshot: PhoneSnapshot): RecordAction[] {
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
    case 'income': {
      const r = parseKey(INCOME_PREFIX, key)
      return r?.month && waitingOf(s.income, r.id, r.month).length
        ? [{ label: 'Отримано', href: addHref('regular-income.receive', key), icon: BadgeCheck }]
        : []
    }
    case 'expenses': {
      const p = parseKey(PAYMENT_PREFIX, key)
      return p?.month && unpaidOf(s.expenses, p.id, p.month)
        ? [{ label: 'Оплачено', href: addHref('subscription.pay', key), icon: WalletCards }]
        : []
    }
    default:
      return []
  }
}
