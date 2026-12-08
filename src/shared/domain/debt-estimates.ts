/**
 * Approximate debt estimates — pure functions, shared by the debt page now and by finance plans later (stage 3).
 * Banks calculate differently (daily interest, statement dates, rounding), so every result is shown with «≈».
 *
 * Model (one step = one monthly payment on the payment day, local noon, clamped to the month's length):
 *  - interest: balance × monthly rate (a yearly rate is divided by 12), charged before the payment;
 *  - card grace period: interest of the months up to `graceUntil` is waived when the debt is repaid in full by then,
 *    otherwise it is charged at the first payment after it (retroactively, as Ukrainian banks do);
 *  - installment: the monthly commission is charged with every payment; when early repayment doesn't stop it, the
 *    commission of the remaining scheduled months is due with the last payment;
 *  - the last payment is only what is left (rounded to kopecks); 50 years without closing = «never».
 */
import { CENT, DEBT_KIND_FIELDS, r2, type DebtKind, type RatePeriod } from './debts'

export interface DebtTerms {
  kind: DebtKind
  balance: number
  rate: number | null
  ratePeriod: RatePeriod
  minPayment: number | null
  minPercent: number | null
  payDay: number | null
  graceUntil: number | null
  /** Installment: payments left on `startAt`. */
  paymentsLeft: number | null
  monthlyFee: number | null
  feeStopsEarly: boolean
  startAt: number
  /** The payment of the month of `startAt` was made before it (inside the balance): the schedule starts a month later. */
  startPaid?: boolean
}

/** Months of simulation before a payment counts as one that never closes the debt. */
export const MAX_MONTHS = 600

const ceil2 = (n: number): number => Math.ceil(n * 100 - 1e-6) / 100

/** Interest per month as a fraction: 3,1 %/міс → 0,031; 36 %/рік → 0,03. Plain and installment debts have none. */
export function monthlyRate(t: Pick<DebtTerms, 'kind' | 'rate' | 'ratePeriod'>): number {
  if (t.kind === 'plain' || t.kind === 'installment' || !t.rate) return 0
  return t.ratePeriod === 'month' ? t.rate / 100 : t.rate / 100 / 12
}

/** Noon of `day` in month `m` of year `y` (m may overflow), clamped to the month's length. */
function onDay(y: number, m: number, day: number): number {
  const last = new Date(y, m + 1, 0).getDate()
  return new Date(y, m, Math.min(day, last), 12).getTime()
}

/**
 * The i-th payment date (0 — the first) counted from `from`: the payment day on or after today, or — without a payment
 * day — a month after `from` on the same day of month.
 */
export function paymentDate(payDay: number | null, from: number, i: number): number {
  const d = new Date(from)
  const y = d.getFullYear()
  const m = d.getMonth()
  const day = payDay ?? d.getDate()
  const today = new Date(y, m, d.getDate()).getTime()
  const shift = payDay === null || onDay(y, m, day) < today ? 1 : 0
  return onDay(y, m + shift + i, day)
}

/**
 * The day an installment's schedule is counted from: the day after `startAt` (a payment on the start day itself is
 * already in the entered balance) — or, when the start month's payment was made before `startAt` (`startPaid`), the
 * first day of the next month: that month's later payment day is no payment still ahead.
 */
export function scheduleStart(t: Pick<DebtTerms, 'startAt' | 'startPaid'>): number {
  const s = new Date(t.startAt)
  const next = new Date(s.getFullYear(), s.getMonth(), s.getDate() + 1).getTime()
  return t.startPaid
    ? Math.max(next, new Date(s.getFullYear(), s.getMonth() + 1, 1).getTime())
    : next
}

/** Installment payments still ahead at `at`: the ones scheduled from `scheduleStart` and before `at` are gone. */
export function paymentsLeftAt(
  t: Pick<DebtTerms, 'paymentsLeft' | 'payDay' | 'startAt' | 'startPaid'>,
  at: number
): number | null {
  if (t.paymentsLeft === null) return null
  let passed = 0
  const today = new Date(new Date(at).setHours(0, 0, 0, 0)).getTime()
  const start = scheduleStart(t)
  while (passed < t.paymentsLeft && paymentDate(t.payDay, start, passed) < today) passed++
  return t.paymentsLeft - passed
}

/**
 * The payment required in the month of `at` (≈): card — the bigger of the fixed minimum and % of the balance; installment
 * — the monthly payment (or balance / payments left + commission); other — the minimum set by hand. Never more than what
 * would close the debt. null — the debt has no monthly payment.
 */
export function requiredPayment(t: DebtTerms, at: number): number | null {
  const b = t.balance
  if (b <= CENT) return 0
  const fee = t.kind === 'installment' ? (t.monthlyFee ?? 0) : 0
  switch (t.kind) {
    case 'card': {
      if (t.minPayment === null && t.minPercent === null) return null
      const byPercent = t.minPercent ? ceil2((b * t.minPercent) / 100) : 0
      return r2(Math.min(b, Math.max(t.minPayment ?? 0, byPercent)))
    }
    case 'installment': {
      if (t.minPayment !== null) return r2(Math.min(t.minPayment, b + fee))
      const left = paymentsLeftAt(t, at)
      return left ? ceil2(b / left + fee) : null
    }
    default:
      return t.minPayment === null ? null : r2(Math.min(t.minPayment, b))
  }
}

/**
 * The payment of the month of `at`, for terms whose `balance` is the balance the month started from: an installment's
 * payments left are counted on the month's first day too. Counted on `at`, a payment made on its day left the same
 * start balance over one payment fewer — 750 / 2 instead of 750 / 3, «Прострочено» the morning after paying.
 */
export function monthPayment(t: DebtTerms, at: number): number | null {
  const d = new Date(at)
  return requiredPayment(t, new Date(d.getFullYear(), d.getMonth(), 1).getTime())
}

export type PayoffEstimate =
  | { kind: 'paid' }
  | {
      kind: 'closes'
      /** Payments until it closes, the last one included. */
      months: number
      closesAt: number
      /** Interest and commissions paid on the way. */
      overpay: number
      /** The last (smaller) payment, with any commission still due. */
      lastPayment: number
      /** The payment is below the month's required one: the bank may add penalties. */
      belowRequired: boolean
    }
  /** The payment doesn't even cover the interest (or is 0): the debt never closes. */
  | { kind: 'never'; belowRequired: boolean }

/** When the debt closes paying `payment` every month from `from`, and the overpayment (≈). */
export function payoff(t: DebtTerms, payment: number, from: number): PayoffEstimate {
  let b = r2(t.balance)
  if (b <= CENT) return { kind: 'paid' }
  const required = requiredPayment(t, from)
  const belowRequired = required !== null && payment < required - CENT
  const rate = monthlyRate(t)
  const installment = t.kind === 'installment'
  const fee = installment ? (t.monthlyFee ?? 0) : 0
  const scheduled = installment ? paymentsLeftAt(t, from) : null
  const grace = t.kind === 'card' ? t.graceUntil : null
  let deferred = 0
  let overpay = 0
  for (let i = 0; i < MAX_MONTHS; i++) {
    const at = paymentDate(t.payDay, from, i)
    let interest = rate > 0 ? r2(b * rate) : 0
    // The grace months' interest charged once after the grace period: not this month's own cost.
    let lump = 0
    if (grace !== null && at <= grace) {
      deferred = r2(deferred + interest)
      interest = 0
    } else if (deferred > 0) {
      lump = deferred
      interest = r2(interest + deferred)
      deferred = 0
    }
    const feeNow = fee > 0 && (t.feeStopsEarly || scheduled === null || i < scheduled) ? fee : 0
    const due = r2(b + interest + feeNow)
    let pay = Math.min(payment, due)
    const next = r2(due - pay)
    overpay = r2(overpay + interest + feeNow)
    if (next <= CENT) {
      // Repaid within the grace period: its interest is waived (`deferred` is dropped).
      if (installment && !t.feeStopsEarly && scheduled !== null && fee > 0) {
        const rest = r2(fee * Math.max(0, scheduled - (i + 1)))
        overpay = r2(overpay + rest)
        pay = r2(pay + rest)
      }
      return {
        kind: 'closes',
        months: i + 1,
        closesAt: at,
        overpay,
        lastPayment: r2(pay),
        belowRequired
      }
    }
    // No progress: the payment is eaten by this month's interest and fees — it would never close. The one-off grace
    // lump is left out: a month with it may grow the balance, the months after it still shrink it.
    if (r2(next - lump) >= b - CENT) return { kind: 'never', belowRequired }
    b = next
  }
  return { kind: 'never', belowRequired }
}

export type CloseByEstimate =
  | { kind: 'paid' }
  /** No payment day left before the date: the whole balance now. */
  | { kind: 'now'; payment: number }
  | { kind: 'monthly'; payment: number; months: number; overpay: number }

/** Payments from `from` up to and including the day `by`. */
export function paymentsUntil(payDay: number | null, from: number, by: number): number {
  const end = new Date(new Date(by).setHours(23, 59, 59, 999)).getTime()
  let n = 0
  while (n < MAX_MONTHS && paymentDate(payDay, from, n) <= end) n++
  return n
}

/** The monthly payment (≈, rounded up to kopecks) that closes the debt by `by`. */
export function paymentToCloseBy(t: DebtTerms, by: number, from: number): CloseByEstimate {
  if (t.balance <= CENT) return { kind: 'paid' }
  const n = paymentsUntil(t.payDay, from, by)
  if (n === 0) return { kind: 'now', payment: r2(t.balance) }
  const fits = (cents: number): PayoffEstimate | null => {
    const e = payoff(t, cents / 100, from)
    return e.kind === 'closes' && e.months <= n ? e : null
  }
  // Enough by construction and always finite: everything due in the first month (a payment in the grace period has no
  // interest, a closing one drops it), so the search is bounded by ~log2 of the balance in kopecks.
  let hi = Math.ceil((t.balance * (1 + monthlyRate(t)) + (t.monthlyFee ?? 0)) * 100) + 1
  if (!Number.isFinite(hi)) return { kind: 'now', payment: r2(t.balance) }
  for (let i = 0; i < 8 && !fits(hi); i++) hi *= 2
  if (!fits(hi)) return { kind: 'now', payment: r2(t.balance) }
  let lo = 0
  while (hi - lo > 1) {
    const mid = Math.floor((lo + hi) / 2)
    if (fits(mid)) hi = mid
    else lo = mid
  }
  const e = fits(hi) as Extract<PayoffEstimate, { kind: 'closes' }>
  return { kind: 'monthly', payment: hi / 100, months: e.months, overpay: e.overpay }
}

/**
 * The terms of a stored debt for the estimates (its balance): only the fields its kind uses — a payment day or a due
 * date kept from another kind is ignored, as the form hides it.
 */
export function termsOf(d: Omit<DebtTerms, 'balance'> & { balance: number }): DebtTerms {
  const has = (f: string): boolean => (DEBT_KIND_FIELDS[d.kind] as readonly string[]).includes(f)
  return {
    kind: d.kind,
    balance: d.balance,
    rate: has('rate') ? d.rate : null,
    ratePeriod: d.ratePeriod,
    minPayment: has('minPayment') ? d.minPayment : null,
    minPercent: has('minPercent') ? d.minPercent : null,
    payDay: has('payDay') ? d.payDay : null,
    graceUntil: has('graceUntil') ? d.graceUntil : null,
    paymentsLeft: has('paymentsLeft') ? d.paymentsLeft : null,
    monthlyFee: has('monthlyFee') ? d.monthlyFee : null,
    feeStopsEarly: d.feeStopsEarly,
    startAt: d.startAt,
    startPaid: d.startPaid ?? false
  }
}
