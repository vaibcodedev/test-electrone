import {
  EXPENSE_INPUT_CATEGORIES,
  INCOME_KINDS,
  EXPENSE_CATEGORY_LABEL,
  INCOME_KIND_LABEL
} from '@shared/domain/finance'

export const CATEGORY_OPTIONS = EXPENSE_INPUT_CATEGORIES.map((c) => ({
  value: c,
  label: EXPENSE_CATEGORY_LABEL[c]
}))

export const KIND_OPTIONS = INCOME_KINDS.map((k) => ({ value: k, label: INCOME_KIND_LABEL[k] }))
