/**
 * More of Фінанси in a phone snapshot (sections-finance.ts): «Виплати з платформ» and «Гроші на платформах» in Доходи,
 * «На життя» in Витрати, a debt's history in Борги. All optional: snapshots of older Vaults have none, and older
 * phone apps drop them.
 */
import { z } from 'zod'
import { id, money, num, str, ts } from './fields'

/** A withdrawal from a platform, as «Виплати з платформ» lists it. */
export const withdrawalSchema = z.object({
  id,
  /** null — «Інше» (not a platform). */
  platformId: id.nullable(),
  /** The platform's name at the time of the snapshot; null — «Інше», or a platform no longer there. */
  platformName: str.nullable(),
  amount: num,
  currency: str,
  /** The withdrawal fee, in `currency`. */
  fee: num,
  /** 1 `currency` = `rate` `receivedCurrency`. */
  rate: num,
  receivedCurrency: str,
  received: num,
  method: str,
  at: ts,
  note: str
})

/**
 * «Гроші на платформах»: what was earned on a platform minus what was withdrawn from it (the platform's currency only).
 * Also the platforms a withdrawal can be made from on the phone.
 */
export const platformBalanceSchema = z.object({
  platformId: id,
  name: str,
  currency: str,
  balance: num,
  /** Withdrawals made on the phone already taken off `balance` (pending-money.ts; Vault never sends it). */
  pending: num.optional()
})

/** «На життя» of one month: each limit with what was spent against it (regular payments never count). */
export const livingMonthSchema = z.object({
  /** yyyy-mm */
  month: str,
  rows: z.array(
    z.object({
      limitId: id,
      category: str,
      currency: str,
      limit: num,
      spent: num,
      /** The same category in currencies without a limit of their own, not in `spent`: shown next to it. */
      otherCurrencies: money,
      /** A limit in the base currency: other currencies already in `spent` at the rate of their day. Older: none. */
      converted: money.optional(),
      /** Expenses added on the phone already in `spent` (pending-money.ts; Vault never sends it). */
      pending: num.optional()
    })
  ),
  budget: money,
  spent: money
})

/** One entry of a debt's history, newest first, with what it did to the balance. */
export const debtEntrySchema = z.object({
  id,
  /** repay | borrow | interest | fee | reconcile */
  kind: str,
  at: ts,
  amount: num,
  /** − repaid, + borrowed or charged; reconcile — the difference to the bank's figure. */
  delta: num,
  balanceAfter: num,
  /** Interest or fees in the entry. */
  charged: num,
  spent: num.nullable(),
  spentCurrency: str.nullable(),
  forMonth: str.nullable(),
  note: str
})

/** History entries per debt at most: the newest ones (the computer has them all). */
export const DEBT_HISTORY_MAX = 100
