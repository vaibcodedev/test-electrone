import { EXPENSE_INPUT_CATEGORIES, INCOME_KINDS } from '@shared/domain/finance'
import { CATEGORY_LABEL, INCOME_KIND_LABEL } from './money'

export const CATEGORY_OPTIONS = EXPENSE_INPUT_CATEGORIES.map((c) => ({
  value: c,
  label: CATEGORY_LABEL[c]
}))

export const KIND_OPTIONS = INCOME_KINDS.map((k) => ({ value: k, label: INCOME_KIND_LABEL[k] }))
