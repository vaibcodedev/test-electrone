/** A month's money, one pool per currency. */

import type { Currency } from '../crm'
import { CENT, r2 } from '../debts'
import type { MoneyByCurrency } from '../finance'
import type { Prepared } from './state'
import { addTo } from './util'

export class Pools {
  private p = new Map<Currency, number>()
  readonly bought: MoneyByCurrency = {}
  readonly sold: MoneyByCurrency = {}
  constructor(private readonly prep: Prepared) {}

  get(c: Currency): number {
    return this.p.get(c) ?? 0
  }
  add(c: Currency, v: number): void {
    this.p.set(c, r2(this.get(c) + v))
  }
  /** Value of everything, in the base currency (foreign surplus at the selling rate). */
  value(): number {
    const base = this.prep.base
    let v = this.get(base)
    for (const [c, x] of this.p) if (c !== base && x > 0) v += x * this.prep.sell(c)
    return r2(v)
  }
  /** Foreign shortfalls are bought with base money; a base shortfall is covered by selling foreign surplus. */
  settle(): void {
    const base = this.prep.base
    for (const [c, x] of [...this.p]) {
      if (c === base || x >= 0) continue
      this.add(base, -(-x * this.prep.buy(c)))
      addTo(this.bought, c, -x)
      this.p.set(c, 0)
    }
    if (this.get(base) < 0) this.drawBase(-this.get(base), null, true)
  }
  /**
   * Settles the month with money in hand (`hand`, spent from): a currency's own shortfall first (no exchange), then
   * `settle`, then what the base currency still lacks — base money in hand, then foreign money in hand sold. Only a
   * shortfall is covered: what is left in hand never enters the pools. Returns what was used, in the base currency.
   */
  settleWith(hand: Map<Currency, number>): number {
    const base = this.prep.base
    const value = (c: Currency, v: number): number => (c === base ? v : v * this.prep.sell(c))
    let used = 0
    for (const [c, v] of hand) {
      const u = Math.min(v, -this.get(c))
      if (u <= CENT) continue
      this.add(c, u)
      hand.set(c, r2(v - u))
      used += value(c, u)
    }
    this.settle()
    const fromBase = Math.min(hand.get(base) ?? 0, -this.get(base))
    if (fromBase > CENT) {
      this.add(base, fromBase)
      hand.set(base, r2((hand.get(base) ?? 0) - fromBase))
      used += fromBase
    }
    for (const [c, v] of hand) {
      const lack = -this.get(base)
      if (lack <= CENT) break
      if (c === base || v <= CENT) continue
      const units = Math.min(v, lack / this.prep.sell(c))
      this.add(base, units * this.prep.sell(c))
      hand.set(c, r2(v - units))
      addTo(this.sold, c, units)
      used += units * this.prep.sell(c)
    }
    return r2(used)
  }
  /** What the month would have after `settle` alone, the pools untouched. */
  settledFree(): number {
    const probe = new Pools(this.prep)
    probe.p = new Map(this.p)
    probe.settle()
    return r2(probe.get(this.prep.base) < 0 ? probe.get(this.prep.base) : probe.value())
  }
  /** Takes `amount` (base value) out of the pools without a trade: money in hand that turned out not to be needed. */
  discard(amount: number): number {
    const base = this.prep.base
    let left = amount
    const fromBase = Math.min(Math.max(0, this.get(base)), left)
    this.add(base, -fromBase)
    left -= fromBase
    for (const [c, x] of [...this.p]) {
      if (left <= CENT) break
      if (c === base || x <= CENT) continue
      const units = Math.min(x, left / this.prep.sell(c))
      this.add(c, -units)
      left -= units * this.prep.sell(c)
    }
    return r2(amount - Math.max(0, left))
  }
  /** Base money: the base pool first, then foreign surplus sold (never `except`). */
  drawBase(amount: number, except: Currency | null, cover = false): number {
    const base = this.prep.base
    let got = cover ? 0 : Math.min(Math.max(0, this.get(base)), amount)
    if (!cover) this.add(base, -got)
    for (const [c, x] of [...this.p]) {
      if (amount - got <= CENT) break
      if (c === base || c === except || x <= CENT) continue
      const rate = this.prep.sell(c)
      const units = Math.min(x, (amount - got) / rate)
      this.add(c, -units)
      addTo(this.sold, c, units)
      got += units * rate
      if (cover) this.add(base, units * rate)
    }
    return r2(got)
  }
  /** Up to `want` of currency `t` for at most `budget` base: same-currency money first, then base money bought. */
  take(t: Currency, want: number, budget: number): { got: number; cost: number } {
    if (want <= CENT || budget <= CENT) return { got: 0, cost: 0 }
    const base = this.prep.base
    if (t === base) {
      const d = this.drawBase(Math.min(want, budget), null)
      return { got: d, cost: d }
    }
    const sell = this.prep.sell(t)
    const buy = this.prep.buy(t)
    let got = Math.min(Math.max(0, this.get(t)), want, budget / sell)
    this.add(t, -got)
    let cost = got * sell
    const rest = want - got
    const room = budget - cost
    if (rest > CENT && room > CENT) {
      const d = this.drawBase(Math.min(rest * buy, room), t)
      got += d / buy
      cost += d
      addTo(this.bought, t, d / buy)
    }
    return { got: r2(got), cost: r2(cost) }
  }
}
