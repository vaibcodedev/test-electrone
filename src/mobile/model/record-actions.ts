/**
 * What can be done with a record on the phone: add from it (a run of a template, a repayment of a debt, money for a
 * plan, «Отримано» for a regular income of a month, «Оплачено» for a regular payment, a sub-task of a card) and
 * «Редагувати».
 */
import {
  ArrowRightLeft,
  BadgeCheck,
  CircleCheck,
  BanknoteArrowDown,
  CalendarPlus,
  HandCoins,
  ListPlus,
  PencilLine,
  PiggyBank,
  Plus,
  Rocket,
  WalletCards,
  type LucideIcon
} from 'lucide-react'
import type { PhoneSection, PhoneSnapshot } from '@shared/domain/phone'
import { addHref } from '../lib/route'
import { doneColumnOf } from './boards'
import { editTarget } from './edits'
import { APPLICATION_PREFIX } from './jobs'
import { BALANCE_PREFIX } from './money'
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
        ? [{ label: 'Запустити', href: addHref('checklist.start', key), icon: Rocket }]
        : []
    }
    case 'debts': {
      const d = s.debts?.items.find((x) => x.id === key)
      if (!d) return []
      // «Ще позичив» / «Нараховано відсотки» — the quieter one, also on a closed debt (as on the computer).
      const more = {
        label: 'Додати до боргу',
        href: addHref('debt.entry', key),
        icon: Plus,
        quiet: true
      }
      return d.status !== 'closed'
        ? [{ label: 'Погашення', href: addHref('debt.repay', key), icon: HandCoins }, more]
        : [more]
    }
    case 'plans': {
      const p = s.plans?.items.find((x) => x.id === key)
      return p && p.kind !== 'payoff'
        ? [{ label: 'Відкласти', href: addHref('plan.contribute', key), icon: PiggyBank }]
        : []
    }
    case 'income': {
      if (key.startsWith(BALANCE_PREFIX))
        return [
          { label: 'Виплата', href: addHref('withdrawal.create', key), icon: BanknoteArrowDown }
        ]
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
    case 'boards': {
      const data = s.boards
      const c = data?.cards.find((x) => x.id === key)
      if (!data || !c) return []
      const done = doneColumnOf(data, c.boardId)
      const inDone = data.columns.find((col) => col.id === c.columnId)?.isDone
      const columns = data.columns.filter((col) => col.boardId === c.boardId).length
      return [
        ...(done && !inDone
          ? [{ label: 'Виконано', href: addHref('card.move', `${key}@done`), icon: CircleCheck }]
          : []),
        ...(columns > 1
          ? [
              {
                label: 'Перенести',
                href: addHref('card.move', key),
                icon: ArrowRightLeft,
                quiet: true
              }
            ]
          : []),
        // A copy of an older Vault has no sub-tasks to add to.
        ...(c.checks
          ? [
              {
                label: 'Підзадача',
                href: addHref('card.subtask', key),
                icon: ListPlus,
                quiet: true
              }
            ]
          : [])
      ]
    }
    case 'jobs': {
      const id = key.startsWith(APPLICATION_PREFIX) ? key.slice(APPLICATION_PREFIX.length) : null
      return id && s.jobs?.applications.some((a) => a.id === id)
        ? [{ label: 'Етап', href: addHref('stage.create', id), icon: CalendarPlus }]
        : []
    }
    default:
      return []
  }
}
