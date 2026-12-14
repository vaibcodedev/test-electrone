/** Exchange rates the forecast needs. */

import type { Currency } from '../crm'
import type { BaseRate } from '../exchange-rates'
import type { PlanContext } from '../plans'

/* ───────────── Rates ───────────── */

/** set — entered by the person; auto — the latest bank rate Vault took itself; withdrawal — the latest withdrawal. */
export type RateFrom = 'set' | 'auto' | 'withdrawal'

export interface ResolvedRate {
  currency: Currency
  sell: number | null
  buy: number | null
  sellFrom: RateFrom | null
  /** Only the person or the bank give a buying rate. */
  buyFrom: Exclude<RateFrom, 'withdrawal'> | null
  withdrawalAt: number | null
  /** The bank's rate of this currency, also when the person's own overrides it («Скинути до автоматичного»). */
  auto: BaseRate | null
  /** Something in this currency may have to be bought (a debt, a payment, a limit, a plan): the buying rate is a must. */
  needsBuy: boolean
}

/**
 * Rates of every foreign currency in use, in this order: the person's own (always first), the latest bank rate Vault
 * took itself, then — for selling only — the latest withdrawal into the base currency. The selling rate never stands
 * in for the buying one: foreign debts would look cheaper than they are.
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
      const auto = ctx.autoRates?.find((r) => r.currency === c) ?? null
      const last = ctx.lastRates.find((r) => r.currency === c)
      const sellFrom: RateFrom | null = set?.sell
        ? 'set'
        : auto
          ? 'auto'
          : last
            ? 'withdrawal'
            : null
      const buyFrom = set?.buy ? 'set' : auto ? 'auto' : null
      return {
        currency: c,
        sell: set?.sell ?? auto?.sell ?? last?.rate ?? null,
        buy: set?.buy ?? auto?.buy ?? null,
        sellFrom,
        buyFrom,
        withdrawalAt: sellFrom === 'withdrawal' ? (last?.at ?? null) : null,
        auto,
        needsBuy: buying.has(c)
      }
    })
}

export const rateMissing = (r: ResolvedRate): boolean =>
  r.sell === null || (r.needsBuy && r.buy === null)
