import type { GoalMetric, GoalPeriod } from '@shared/domain/freelance'

export const GOAL_METRIC_LABEL: Record<GoalMetric, string> = {
  net_income: 'Чистий дохід',
  proposals: 'Відгуки',
  replies: 'Відповіді',
  contracts: 'Контракти',
  reply_rate: 'Частка відповідей',
  hire_rate: 'Частка контрактів'
}

export const GOAL_PERIOD_LABEL: Record<GoalPeriod, string> = {
  week: 'Тиждень',
  month: 'Місяць'
}

export const SEVERITY_LABEL: Record<number, string> = {
  1: 'Обережно',
  2: 'Серйозно',
  3: 'Критично'
}

/** What «Оплату верифіковано» means (proposal, its card, a client's platform): Upwork's «Payment verified». */
export const VERIFIED_HINT =
  'Клієнт підтвердив спосіб оплати на майданчику (на Upwork — позначка «Payment verified»): менший ризик, що робота лишиться неоплаченою.'
