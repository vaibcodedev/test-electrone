/** Filter rows of Доходи and Витрати: the month, as their pages in Vault have it. */
import { monthName } from '@/lib/format/month'
import { monthOf } from '@shared/domain/plans/months'
import { MONTH_RECORDS } from '../finance'
import { BALANCE_PREFIX, LIVING_PREFIX } from '../money'
import { incomesIn, incomesOff, paymentsIn, paymentsOff } from '../regular'
import type { SectionView } from '../types'
import { valueOf } from './helpers'
import type { Control, FilterState, SectionFilter } from './types'

/* ───────── Доходи й витрати: the month ───────── */

const MONTH = 'month'

/** The months the snapshot has totals for, newest first. */
const monthsOf = (data: { months: { month: string }[] }): string[] =>
  [...new Set(data.months.map((m) => m.month))].sort().reverse()

/** The chosen month while the snapshot has it; otherwise its newest. */
function monthIn(data: { months: { month: string }[] }, state: FilterState): string {
  const months = monthsOf(data)
  const chosen = valueOf(state, MONTH)
  return chosen && months.includes(chosen) ? chosen : (months[0] ?? '')
}

const monthControl = (data: { months: { month: string }[] }, state: FilterState): Control[] => {
  const months = monthsOf(data)
  return months.length ? [{ kind: 'month', id: MONTH, value: monthIn(data, state), months }] : []
}

/** Cards kept among the month records (limits, balances) shown as a group of the month's view. */
const lifted = (view: SectionView, id: string, prefix: string): SectionView['groups'] => {
  const entries = (view.groups.find((g) => g.id === MONTH_RECORDS)?.entries ?? []).filter((e) =>
    e.key.startsWith(prefix)
  )
  return entries.length ? [{ id, title: '', entries }] : []
}

/** The page's cards of the month, in its order; the first tile needs no month — the switch over it names it. */
const titled = (
  view: SectionView,
  titles: Record<string, string>,
  order: string[],
  extra: SectionView['groups'] = []
): SectionView => {
  const groups = [...view.groups, ...extra]
  return {
    ...view,
    summary: view.summary?.map((f, i) => (i === 0 ? { ...f, label: 'Дохід' } : f)),
    groups: order.flatMap((id) =>
      groups.filter((g) => g.id === id).map((g) => ({ ...g, title: titles[id] ?? g.title }))
    )
  }
}

export const incomeFilter: SectionFilter<'income'> = {
  controls: monthControl,
  apply: (data, state) => {
    const month = monthIn(data, state)
    return {
      months: data.months.filter((m) => m.month === month),
      other: data.other.filter((i) => monthOf(i.at) === month),
      contracts: data.contracts.filter((c) => monthOf(c.paidAt) === month),
      // The month's regular incomes (with their occurrences), then the switched-off ones, to be found and changed.
      regular: [...incomesIn(data, month), ...incomesOff(data, month)],
      withdrawals: data.withdrawals?.filter((w) => monthOf(w.at) === month),
      platforms: data.platforms
    }
  },
  // The page's cards for the month: regular income, other income, then contract payments; the month's totals last.
  shape: (view, state, data) => {
    const month = monthName(monthIn(data, state))
    return titled(
      view,
      {
        regular: `Регулярні доходи на ${month}`,
        'regular-templates': 'Вимкнені регулярні доходи',
        other: `Інші доходи за ${month}`,
        contracts: 'Оплати за контрактами',
        withdrawals: `Виплати з платформ за ${month}`,
        balances: 'Гроші на платформах',
        months: 'Підсумки місяця'
      },
      ['regular', 'other', 'contracts', 'withdrawals', 'balances', 'regular-templates', 'months'],
      lifted(view, 'balances', BALANCE_PREFIX)
    )
  },
  ownSummary: true
}

export const expensesFilter: SectionFilter<'expenses'> = {
  controls: monthControl,
  apply: (data, state) => {
    const month = monthIn(data, state)
    return {
      months: data.months.filter((m) => m.month === month),
      items: data.items.filter((e) => monthOf(e.at) === month),
      // The month's payments, then the others (another month's yearly ones, switched off), to be found and changed.
      regular: [...paymentsIn(data, month), ...paymentsOff(data, month)],
      living: data.living?.filter((l) => l.month === month)
    }
  },
  shape: (view, state, data) => {
    const month = monthName(monthIn(data, state))
    return titled(
      view,
      {
        regular: `Регулярні платежі на ${month}`,
        living: `На життя за ${month}`,
        items: `Витрати за ${month}`,
        'regular-templates': 'Інші регулярні платежі',
        months: 'Підсумки місяця'
      },
      ['regular', 'living', 'items', 'regular-templates', 'months'],
      lifted(view, 'living', LIVING_PREFIX)
    )
  },
  ownSummary: true
}
