/** Shared assumptions and «Скільки є зараз». */

import { z } from 'zod'
import { MAX } from '../limits'
import { patchOf } from '../common'
import { CURRENCIES, type Currency } from '../crm'
import { INCOME_MODES, money, monthSchema } from './plan'

/* ───────────── Shared assumptions ───────────── */

/** 1 unit of a foreign currency in the base currency: GBP → UAH is ~55, so 1 000 is a generous ceiling. */
const rateSchema = z.number().min(0.0001).max(1000)

export const planRateSchema = z.object({
  currency: z.enum(CURRENCIES),
  /** Selling the foreign currency (income in it → base). */
  sell: rateSchema.nullable().default(null),
  /** Buying it with the base currency (a debt or a payment in it). */
  buy: rateSchema.nullable().default(null)
})

export type PlanRate = z.output<typeof planRateSchema>

export const planSettingsSchema = z.object({
  /** The currency plans are counted in (the person's main money). */
  baseCurrency: z.enum(CURRENCIES).default('UAH'),
  incomeMode: z.enum(INCOME_MODES).default('median'),
  /** «Своя сума»: income per month besides regular incomes, in the base currency. */
  incomeOwn: money.nullable().default(null),
  /**
   * Safety margin per month (base currency): a reserve, not a bill — it takes only what would go to the plans, never
   * makes or deepens a shortfall; the current month takes its share of the days left.
   */
  margin: money.default(0),
  rates: z.array(planRateSchema).max(CURRENCIES.length).default([]),
  /** Spending per month that no regular payment, living limit or debt covers (connects, hardware), per currency. */
  otherSpending: z
    .array(z.object({ currency: z.enum(CURRENCIES), amount: money }))
    .max(CURRENCIES.length)
    .default([]),
  /**
   * «Гроші на витрати до кінця місяця», per currency: money in hand for what the current month still needs (unpaid
   * payments, the rest of the limits, debt payments). It covers only that month's shortfall and never goes to a plan;
   * it counts only in `inHandMonth`, the month it was set in (main stamps it).
   */
  inHand: z
    .array(z.object({ currency: z.enum(CURRENCIES), amount: money }))
    .max(CURRENCIES.length)
    .default([]),
  inHandMonth: monthSchema.nullable().default(null),
  /** When `inHand` was set (main stamps it): contributions recorded after it come off that money. null — all of them. */
  inHandAt: z.number().nullable().default(null)
})

export const planSettingsPatchSchema = patchOf(planSettingsSchema)

export type PlanSettings = z.output<typeof planSettingsSchema>

export type PlanSettingsPatch = z.input<typeof planSettingsPatchSchema>

export const DEFAULT_PLAN_SETTINGS: PlanSettings = planSettingsSchema.parse({})

/** «Гроші на витрати до кінця місяця» that still count in `month`: none once the month they were set in is over. */
export function inHandOf(
  s: Pick<PlanSettings, 'inHand' | 'inHandMonth'>,
  month: string
): { currency: Currency; amount: number }[] {
  return s.inHandMonth === month ? s.inHand.filter((h) => h.amount > 0) : []
}

/* ───────────── «Скільки є зараз» ───────────── */

export const cashBalanceInputSchema = z.object({
  /** Where the money is: a card, cash, a deposit. */
  name: z.string().trim().min(1).max(MAX.label),
  amount: money,
  currency: z.enum(CURRENCIES).default('UAH')
})

export const cashBalancePatchSchema = patchOf(cashBalanceInputSchema)

export type CashBalanceInput = z.input<typeof cashBalanceInputSchema>

export type CashBalancePatch = z.input<typeof cashBalancePatchSchema>

export interface CashBalance {
  id: string
  name: string
  amount: number
  currency: Currency
  createdAt: number
  /** When the amount was last set: the date the person sees next to it. */
  updatedAt: number
}
