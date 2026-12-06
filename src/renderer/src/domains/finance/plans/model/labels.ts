import type { Currency } from '@shared/domain/crm'
import {
  PLAN_KIND_LABEL,
  type DebtOrder,
  type IncomeMode,
  type PlanKind
} from '@shared/domain/plans'
import type { PlanStatus } from '@shared/domain/plan-engine'
import { format } from 'date-fns'
import { fmtMonth } from '@shared/dates'
import { LOCALE } from '@/lib/format/format'

export const KIND_LABEL: Record<PlanKind, string> = PLAN_KIND_LABEL

/** One line under each kind in the form: what it answers. */
export const KIND_HINT: Record<PlanKind, string> = {
  save: 'Скільки відкладати щомісяця, щоб зібрати суму до потрібного місяця',
  payoff: 'Скільки платити понад мінімальні платежі, щоб закрити борги до місяця',
  cushion: 'Запас на випадок, якщо дохід зникне: сума або кілька місяців обов’язкових витрат'
}

export const ORDER_LABEL: Record<DebtOrder, string> = {
  deadline: 'Найближчий термін',
  rate: 'Найбільший відсоток',
  balance: 'Найменший залишок'
}

export const ORDER_HINT: Record<DebtOrder, string> = {
  deadline: 'Спершу борг із найближчим терміном повернення чи кінцем пільгового періоду кредитки',
  rate: 'Спершу найдорожчий борг — так менше переплата відсотків',
  balance: 'Спершу найменший борг — швидше закривається перший'
}

export const INCOME_MODE_LABEL: Record<IncomeMode, string> = {
  median: 'Медіана 6 місяців',
  last: 'Минулий місяць',
  own: 'Своя сума'
}

export const STATUS: Record<
  PlanStatus,
  { label: string; variant: 'success' | 'warn' | 'info' | 'destructive' | 'soft' }
> = {
  fits: { label: 'Встигаєте', variant: 'success' },
  short: { label: 'Не встигаєте', variant: 'warn' },
  past: { label: 'Термін минув', variant: 'warn' },
  done: { label: 'Досягнуто', variant: 'success' },
  nothing: { label: 'Платити нічого', variant: 'soft' },
  invalid: { label: 'Перевірте план', variant: 'destructive' },
  'needs-rate': { label: 'Потрібен курс', variant: 'info' },
  'needs-terms': { label: 'Потрібен платіж розстрочки', variant: 'info' }
}

/** Whole units: every plan figure is an estimate, kopecks would only pretend to be exact. «25 000 ₴». */
export function money(n: number, currency: Currency): string {
  try {
    return new Intl.NumberFormat('uk-UA', {
      style: 'currency',
      currency,
      maximumFractionDigits: 0,
      minimumFractionDigits: 0
    }).format(Math.round(n))
  } catch {
    return `${Math.round(n).toLocaleString('uk-UA')} ${currency}`
  }
}

/** «≈ 25 000 ₴» — a converted or forecast sum. */
export const approx = (n: number, currency: Currency): string => `≈ ${money(n, currency)}`

/** «липня 2027» — after «до» / «з». */
export const monthText = fmtMonth

/** «грудня» — after «з» inside the current or next year. */
export function monthGen(month: string): string {
  const [y, m] = month.split('-').map(Number)
  return format(new Date(y, m - 1, 1), 'MMMM', { locale: LOCALE })
}

/** The plan has not started yet: its month share is not counted, so lists show «Стартує з …» instead of a month bar. */
export const startsLater = (p: { startMonth: string }, current: string): boolean =>
  current !== '' && p.startMonth > current
