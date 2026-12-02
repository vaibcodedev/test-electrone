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
