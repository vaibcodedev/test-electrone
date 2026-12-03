import {
  EXPENSE_INPUT_CATEGORIES,
  INCOME_KINDS,
  EXPENSE_CATEGORY_LABEL,
  INCOME_KIND_LABEL,
  MAX_EVERY_WEEKS,
  REGULAR_PERIODS,
  REGULAR_PERIOD_LABEL,
  WEEKDAYS
} from '@shared/domain/finance'

export const CATEGORY_OPTIONS = EXPENSE_INPUT_CATEGORIES.map((c) => ({
  value: c,
  label: EXPENSE_CATEGORY_LABEL[c]
}))

export const KIND_OPTIONS = INCOME_KINDS.map((k) => ({ value: k, label: INCOME_KIND_LABEL[k] }))

/** «Як часто» of a regular income. */
export const PERIOD_OPTIONS = REGULAR_PERIODS.map((p) => ({
  value: p,
  label: REGULAR_PERIOD_LABEL[p]
}))

/** Monday first; the value is Date.getDay() as text (a Select value). */
export const WEEKDAY_OPTIONS = WEEKDAYS.map((w) => ({ value: String(w.value), label: w.label }))

/** «Кожного тижня», «Раз на 2 тижні»… */
export const EVERY_WEEKS_OPTIONS = Array.from({ length: MAX_EVERY_WEEKS }, (_, i) => ({
  value: String(i + 1),
  label: i === 0 ? 'Кожного тижня' : `Раз на ${i + 1} тижні`
}))
