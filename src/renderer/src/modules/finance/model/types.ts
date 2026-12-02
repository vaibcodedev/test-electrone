import { type Income, type RegularIncome } from '@shared/domain/finance'
import type { IncomeMode } from '../components/dialogs/income-dialog'

/** What the page's single income dialog opens with. */
export type IncomeEdit =
  | { mode: IncomeMode }
  | { mode: 'once'; income: Income }
  | { mode: 'regular'; regular: RegularIncome }
