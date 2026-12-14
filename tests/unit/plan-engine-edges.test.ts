/**
 * Фінплани at the line between «Встигаєте» and «Не встигаєте»: exactly enough and a kopeck short, «Уже відкладено»
 * in another currency than the plan (sold at the selling rate, bought at the buying one; no rate — the plan waits for
 * one, never 1:1), a plan of 0 and a deadline in the current month. «Today» is 1 December 2026.
 */
import { describe, expect, it } from 'vitest'
import { forecastPlans, planPot } from '@shared/domain/plan-engine'
import {
  DEFAULT_PLAN_SETTINGS,
  planProblem,
  type Plan,
  type PlanContext,
  type PlanSettings
} from '@shared/domain/plans'

const NOW = new Date(2026, 11, 1, 12).getTime()

type CtxOver = Omit<Partial<PlanContext>, 'settings'> & { settings?: Partial<PlanSettings> }

/** Income 60 000, rent 15 000, living 22 000, a long loan's 5 000: 18 000 free a month. */
function ctx(over: CtxOver = {}): PlanContext {
  const { settings, ...rest } = over
  return {
    now: NOW,
    month: '2026-12',
    settings: { ...DEFAULT_PLAN_SETTINGS, incomeMode: 'own', incomeOwn: 60000, ...settings },
    regularIncomes: [],
    incomeHistory: [],
    withdrawalFees: [],
    lastRates: [],
    regularPayments: [
      {
        id: 'rent',
        title: 'Оренда',
        amount: 15000,
        currency: 'UAH',
        period: 'monthly',
        essential: true,
        startedAt: null,
        billingDay: 1,
        billingMonth: 0
      }
    ],
    livingLimits: [{ id: 'l1', category: 'groceries', currency: 'UAH', amount: 22000 }],
    livingHistory: [],
    otherHistory: [],
    debts: [
      {
        id: 'loan',
        title: 'Борг',
        currency: 'UAH',
        kind: 'other',
        balance: 1_000_000,
        rate: null,
        ratePeriod: 'year',
        minPayment: 5000,
        minPercent: null,
        payDay: 10,
        graceUntil: null,
        paymentsLeft: null,
        monthlyFee: null,
        feeStopsEarly: false,
        startAt: NOW,
        dueAt: null,
        required: 5000,
        paidThisMonth: 0
      }
    ],
    owed: [],
    balances: [],
    current: { receivedRegular: [], paidRegular: [], livingSpent: [] },
    plans: [],
    ...rest
  }
}

let seq = 0
function plan(p: Partial<Plan>): Plan {
  seq++
  return {
    id: p.id ?? `p${seq}`,
    title: 'План',
    kind: 'save',
    amount: null,
    currency: 'UAH',
    deadline: '2027-08',
    startMonth: '2027-01',
    saved: 0,
    savedCurrency: null,
    cushionMonths: null,
    debtIds: null,
    debtOrder: 'deadline',
    note: '',
    position: seq,
    createdAt: 0,
    updatedAt: 0,
    ...p
  }
}

const status = (p: Plan, over: CtxOver = {}): string =>
  forecastPlans(ctx({ ...over, plans: [p] })).plans[0].status

describe('«Встигаєте» or not: the line', () => {
  it('8 × 18 000 = 144 000: exactly that fits, a kopeck more does not', () => {
    expect(status(plan({ amount: 144000 }))).toBe('fits')
    expect(status(plan({ amount: 144000.01 }))).toBe('short')
  })

  it('already put aside: a kopeck short of the line is short, the line itself fits', () => {
    expect(status(plan({ amount: 200000, saved: 56000 }))).toBe('fits')
    expect(status(plan({ amount: 200000, saved: 55999.99 }))).toBe('short')
  })

  it('put aside as much as the target, or more — done; a kopeck less — not done', () => {
    expect(status(plan({ amount: 1000, saved: 1000 }))).toBe('done')
    expect(status(plan({ amount: 1000, saved: 999.99 }))).not.toBe('done')
  })

  it('a plan of 0 is refused, never «done» or «fits»', () => {
    const zero = plan({ amount: 0 })
    expect(planProblem(zero)).toBe('Вкажіть суму більше 0')
    expect(status(zero)).toBe('invalid')
    expect(status(plan({ amount: null }))).toBe('invalid')
  })

  it('a deadline this month: only the money still ahead this month counts', () => {
    // Started this month, due this month: December gives the plan what is left of it, nothing more.
    const p = plan({ amount: 1_000_000, startMonth: '2026-12', deadline: '2026-12' })
    const r = forecastPlans(ctx({ plans: [p] })).plans[0]
    expect(r.status).toBe('short')
    expect(r.months).toBe(1)
  })
})

describe('«Уже відкладено» in another currency', () => {
  const rates = [{ currency: 'USD' as const, sell: 40, buy: 42 }]

  it('dollars for a hryvnia plan are sold at the selling rate: 1 000 $ = 40 000 ₴', () => {
    const p = plan({ amount: 184000, saved: 1000, savedCurrency: 'USD' })
    const r = forecastPlans(ctx({ settings: { rates }, plans: [p] })).plans[0]
    expect(r.saved).toBe(40000)
    expect(r.savedField).toBe(1000)
    expect(r.savedCurrency).toBe('USD')
    expect(r.status).toBe('fits')
    // At the buying rate (42) it would have been 42 000 — never: one kopeck more needed is short.
    expect(
      status(plan({ amount: 184000.01, saved: 1000, savedCurrency: 'USD' }), {
        settings: { rates }
      })
    ).toBe('short')
  })

  it('hryvnias for a dollar plan buy dollars at the buying rate: 4 200 ₴ = 100 $', () => {
    const p = plan({ amount: 500, currency: 'USD', saved: 4200, savedCurrency: 'UAH' })
    const r = forecastPlans(ctx({ settings: { rates }, plans: [p] })).plans[0]
    expect(r.saved).toBe(100)
    expect(r.currency).toBe('USD')
  })

  it('no rate of the saved currency: the plan waits for one, and the pot is unknown, never 1:1', () => {
    const p = plan({ amount: 184000, saved: 1000, savedCurrency: 'USD' })
    const c = ctx({ plans: [p] })
    expect(forecastPlans(c).plans[0].status).toBe('needs-rate')
    expect(planPot(c, p)).toBeNull()
    expect(planPot(ctx({ settings: { rates }, plans: [p] }), p)).toMatchObject({
      field: 1000,
      currency: 'USD',
      now: 40000,
      base: 40000,
      spent: 0
    })
  })

  it('contributions after «Уже відкладено» add to it; the ones before it are already inside', () => {
    const p = plan({ amount: 200000, saved: 50000, savedAt: 1000 })
    const c = ctx({
      plans: [p],
      contributions: [
        {
          id: 'c1',
          planId: p.id,
          amount: 6000,
          currency: 'UAH',
          at: NOV(20),
          note: '',
          createdAt: 999,
          updatedAt: 999
        },
        {
          id: 'c2',
          planId: p.id,
          amount: 6000,
          currency: 'UAH',
          at: NOV(25),
          note: '',
          createdAt: 1001,
          updatedAt: 1001
        }
      ]
    })
    const r = forecastPlans(c).plans[0]
    expect(r.saved).toBe(56000)
    expect(r.status).toBe('fits')
  })
})

function NOV(d: number): number {
  return new Date(2026, 10, d, 12).getTime()
}
