/** Exchange rates the forecast needs. */

import type { Currency } from '../crm'
import { type PlanContext } from '../plans'

/* ───────────── Rates ───────────── */

export interface ResolvedRate {
  currency: Currency
  sell: number | null
  buy: number | null
  /** set — entered by the person; withdrawal — the latest withdrawal into the base currency. */
  sellFrom: 'set' | 'withdrawal' | null
  withdrawalAt: number | null
  /** Something in this currency may have to be bought (a debt, a payment, a limit, a plan): the buying rate is a must. */
  needsBuy: boolean
}

/**
 * Rates of every foreign currency in use. The selling one may come from the latest withdrawal; the buying one only from
 * the person — taking the selling rate for it would make foreign debts look cheaper than they are.
 */
export function resolveRates(
  ctx: PlanContext,
  used: Currency[],
  buying: Set<Currency>
): ResolvedRate[] {
  const base = ctx.settings.baseCurrency
  return used
    .filter((c) => c !== base)
    .map((c) => {
      const set = ctx.settings.rates.find((r) => r.currency === c)
      const last = ctx.lastRates.find((r) => r.currency === c)
      const sell = set?.sell ?? last?.rate ?? null
      const sellFrom = set?.sell ? 'set' : last ? 'withdrawal' : null
      const needsBuy = buying.has(c)
      return {
        currency: c,
        sell,
        buy: set?.buy ?? null,
        sellFrom,
        withdrawalAt: sellFrom === 'withdrawal' ? (last?.at ?? null) : null,
        needsBuy
      }
    })
}

export const rateMissing = (r: ResolvedRate): boolean =>
  r.sell === null || (r.needsBuy && r.buy === null)
