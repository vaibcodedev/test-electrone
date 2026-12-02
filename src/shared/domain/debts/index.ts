/**
 * Debts (Фінанси › Борги): what I owe and what is owed to me. A debt is entered with its CURRENT balance on a date (no
 * past history needed); its history — repayments, more borrowing, interest and fees, «Звірити залишок» — lives in
 * `debt_entries`, and the balance is always derived from the start balance + the entries (`debtLedger`), never stored.
 *
 * Money rules: borrowed money is no income, repaying the principal is no expense, money returned to me is no income.
 * Only interest and fees on my debts are expenses — derived from the entries (`debtCharges`), counted once in the
 * month totals; they never become rows of `expenses` that could be edited or deleted elsewhere.
 * Each debt keeps its own currency; sums are per currency, never converted.
 */

export { r2, CENT } from './cents'
export {
  ledgerOrder,
  debtLedger,
  dueLeft,
  debtStatus,
  closedAtOf,
  debtCharges,
  overpaidRepays,
  newOverpayment,
  dayStart,
  BEFORE_START_ERROR,
  kindField,
  repayOverBalance
} from './ledger'
export type { DebtCharge } from './ledger'
export {
  DEBT_DIRECTIONS,
  DEBT_KINDS,
  DEBT_KIND_LABEL,
  OWED_KINDS,
  RATE_PERIODS,
  DEBT_AMOUNT_MAX,
  debtInputSchema,
  debtPatchSchema,
  DEBT_KIND_FIELDS,
  DEBT_ENTRY_KINDS,
  DEBT_ENTRY_LABEL,
  debtEntryInputSchema,
  debtEntryPatchSchema,
  debtListQuerySchema
} from './schemas'
export type {
  DebtDirection,
  DebtKind,
  RatePeriod,
  DebtInput,
  DebtPatch,
  DebtEntryKind,
  DebtEntryInput,
  DebtEntryPatch,
  DebtEntry,
  DebtEntryRow,
  DebtStatus,
  Debt,
  DebtListQuery,
  DebtSummary
} from './schemas'
