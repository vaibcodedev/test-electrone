/**
 * Фінплани engine: worked examples checked by hand, several plans by priority, currencies with two rates, debts that end
 * or come due inside a plan, and the edges (no free money, past deadlines, nothing to pay, huge sums).
 */
import { describe, expect, it } from 'vitest'
import {
  forecastIncome,
  forecastPlans,
  planOptions,
  HORIZON_MAX,
  livingSuggestions,
  otherSuggestions
} from '@shared/domain/plan-engine'
import {
  DEFAULT_PLAN_SETTINGS,
  planProblem,
  type Plan,
  type PlanContext,
  type PlanDebt,
  type PlanSettings
} from '@shared/domain/plans'

/** «Today» of every test: 1 December 2026, so the current month is 2026-12 and plans start in January. */
const NOW = new Date(2026, 11, 1, 12).getTime()
/** A monthly regular income's schedule (the day goes next to it). */
const MONTHLY = {
  period: 'month',
  weekday: 1,
  everyWeeks: 1,
  weekdaysOnly: false,
  createdAt: NOW
} as const
const day = (y: number, m: number, d: number): number => new Date(y, m - 1, d, 12).getTime()

/** Overrides of a context: any field, with `settings` given partially. */
type CtxOver = Omit<Partial<PlanContext>, 'settings'> & { settings?: Partial<PlanSettings> }

function ctx(over: CtxOver = {}): PlanContext {
  const { settings, ...rest } = over
  return {
    now: NOW,
    month: '2026-12',
    settings: { ...DEFAULT_PLAN_SETTINGS, ...settings },
    regularIncomes: [],
    incomeHistory: [],
    withdrawalFees: [],
    lastRates: [],
    regularPayments: [],
    livingLimits: [],
    livingHistory: [],
    otherHistory: [],
    debts: [],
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

function debt(d: Partial<PlanDebt>): PlanDebt {
  seq++
  return {
    id: d.id ?? `d${seq}`,
    title: 'Борг',
    currency: 'UAH',
    kind: 'other',
    balance: 1000,
    rate: null,
    ratePeriod: 'year',
    minPayment: null,
    minPercent: null,
    payDay: 10,
    graceUntil: null,
    paymentsLeft: null,
    monthlyFee: null,
    feeStopsEarly: false,
    startAt: NOW,
    dueAt: null,
    required: null,
    paidThisMonth: 0,
    ...d
  }
}

/** The person's numbers from the brief: income 60 000, regular 15 000, living 22 000, a debt minimum of 5 000. */
function example(over: CtxOver = {}): PlanContext {
  return ctx({
    settings: { incomeMode: 'own', incomeOwn: 60000, ...over.settings },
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
    // A long loan: its minimum stays the same for the whole plan.
    debts: [debt({ id: 'loan', balance: 1_000_000, minPayment: 5000, required: 5000 })],
    ...over
  })
}

describe('worked example: 200 000 ₴ in 8 months', () => {
  it('free 18 000 a month, 25 000 needed: short by 7 000, 12 months or 144 000', () => {
    const p = plan({ id: 'car', amount: 200000, startMonth: '2027-01', deadline: '2027-08' })
    const f = forecastPlans(example({ plans: [p] }))
    const r = f.plans[0]
    expect(r.breakdown).toMatchObject({
      month: '2027-01',
      income: 60000,
      regular: 15000,
      living: 22000,
      debts: 5000,
      free: 18000,
      higher: 0,
      available: 18000
    })
    expect(r.months).toBe(8)
    expect(r.status).toBe('short')
    expect(r.monthly).toBe(25000)
    expect(r.byDeadline).toBe(144000)
    expect(r.achievable).toBe(144000)
    expect(r.shortfall).toBe(56000)
    // 200 000 / 18 000 = 11,1 → the 12th month from January.
    expect(r.reachedAt).toBe('2027-12')
    const o = planOptions(example({ plans: [p] }), 'car')!
    expect(o.earnMore).toBe(7000)
    // Each option re-counted: 12 months fits, the biggest sum by August is 144 000.
    expect(o.deadline).toBe('2027-12')
    expect(o.amount).toBe(144000)
    // The current month is counted for the debts but gives the plan nothing: it starts in January.
    expect(f.months[0].month).toBe('2026-12')
    expect(f.months[0].plans).toEqual([])
  })

  it('fits with 7 000 more income: 25 000 a month from January to August', () => {
    const p = plan({ amount: 200000 })
    const r = forecastPlans(
      example({ settings: { incomeMode: 'own', incomeOwn: 67000 }, plans: [p] })
    ).plans[0]
    expect(r.status).toBe('fits')
    expect(r.monthly).toBe(25000)
    expect(r.reachedAt).toBe('2027-08')
    expect(r.cuts).toEqual([])
  })

  it('already saved and a safety margin both count', () => {
    const p = plan({ amount: 200000, saved: 56000 })
    const r = forecastPlans(example({ plans: [p] })).plans[0]
    // 144 000 left over 8 months = 18 000 — exactly the free money.
    expect(r.need).toBe(144000)
    expect(r.status).toBe('fits')
    const tight = forecastPlans(
      example({ settings: { incomeMode: 'own', incomeOwn: 60000, margin: 1000 }, plans: [p] })
    ).plans[0]
    // The margin is taken from what would go to the plans: still 18 000 free, 17 000 for the plan.
    expect(tight.breakdown).toMatchObject({ free: 18000, margin: 1000, available: 17000 })
    expect(tight.status).toBe('short')
  })

  it('a monthly payment started this month after its day is first paid next month', () => {
    const p = plan({ amount: 200000 })
    const c = example({ plans: [p] })
    // Today is 1 December: one started today with the 15th as its day is due this month; one started on
    // 20 November with the 5th — in December; one starting on 10 December with the 5th — first in January.
    c.regularPayments.push(
      { ...c.regularPayments[0], id: 'a', amount: 100, startedAt: NOW, billingDay: 15 },
      {
        ...c.regularPayments[0],
        id: 'b',
        amount: 200,
        startedAt: day(2026, 11, 20),
        billingDay: 5
      },
      { ...c.regularPayments[0], id: 'c', amount: 400, startedAt: day(2026, 12, 10), billingDay: 5 }
    )
    const f = forecastPlans(c)
    expect(f.months[0].regular).toBe(15000 + 100 + 200)
    expect(f.months.find((m) => m.month === '2027-01')!.regular).toBe(15000 + 100 + 200 + 400)
  })

  it('not essential regular payments are offered as cuts with their monthly share; a yearly one counts 1/12', () => {
    const p = plan({ amount: 200000 })
    const c = example({ plans: [p] })
    c.regularPayments.push(
      {
        id: 'tv',
        title: 'Netflix',
        amount: 400,
        currency: 'UAH',
        period: 'monthly',
        essential: false,
        startedAt: null,
        billingDay: 1,
        billingMonth: 0
      },
      {
        id: 'dom',
        title: 'Домен',
        amount: 1200,
        currency: 'UAH',
        period: 'yearly',
        essential: false,
        startedAt: null,
        billingDay: 1,
        billingMonth: 0
      }
    )
    const f = forecastPlans(c)
    const r = f.plans[0]
    // The breakdown is January's: the yearly domain is paid whole then.
    expect(r.breakdown?.regular).toBe(16600)
    expect(f.months.find((m) => m.month === '2027-02')!.regular).toBe(15400)
    expect(r.cuts.map((x) => [x.title, x.monthly])).toEqual([
      ['Netflix', 400],
      ['Домен', 100]
    ])
    expect(r.cutsTotal).toBe(500)
  })

  it('a yearly payment is spent whole in its month, not 1/12 every month', () => {
    // A 12 000 domain paid in March, a plan until April: March must have all 12 000, the other months nothing of it.
    const p = plan({ amount: 50000, startMonth: '2027-01', deadline: '2027-04' })
    const c = example({ plans: [p] })
    c.regularPayments.push({
      id: 'dom',
      title: 'Домен',
      amount: 12000,
      currency: 'UAH',
      period: 'yearly',
      essential: true,
      startedAt: null,
      billingDay: 10,
      billingMonth: 2
    })
    const f = forecastPlans(c)
    const regular = (m: string): number => f.months.find((x) => x.month === m)!.regular
    expect(regular('2027-01')).toBe(15000)
    expect(regular('2027-02')).toBe(15000)
    expect(regular('2027-03')).toBe(27000)
    expect(regular('2027-04')).toBe(15000)
    // 18 000 free a month but March has 6 000: 72 000 − 12 000 = 60 000 by April — the 50 000 still fits.
    expect(f.plans[0].status).toBe('fits')
    const big = plan({ amount: 66000, startMonth: '2027-01', deadline: '2027-04' })
    expect(forecastPlans({ ...c, plans: [big] }).plans[0].status).toBe('short')
  })
})

describe('several plans share the free money by priority', () => {
  it('each takes its even share; the same money is never promised twice', () => {
    const a = plan({ id: 'a', amount: 40000, deadline: '2027-04' })
    const b = plan({ id: 'b', amount: 32000, deadline: '2027-04' })
    const f = forecastPlans(example({ plans: [a, b] }))
    expect(f.plans.map((r) => [r.status, r.monthly])).toEqual([
      ['fits', 10000],
      ['fits', 8000]
    ])
    expect(f.plans[1].breakdown).toMatchObject({ free: 18000, higher: 10000, available: 8000 })
    for (const m of f.months) {
      const taken = m.plans.reduce((s, x) => s + x.base, 0)
      expect(taken).toBeLessThanOrEqual(m.free + 0.01)
    }
  })

  it('the lower plan gets only what is left; swapping the priority swaps who is short', () => {
    const a = plan({ id: 'a', amount: 40000, deadline: '2027-04' })
    const b = plan({ id: 'b', amount: 40000, deadline: '2027-04' })
    const f = forecastPlans(example({ plans: [a, b] }))
    expect(f.plans.map((r) => r.status)).toEqual(['fits', 'short'])
    expect(f.plans[1].byDeadline).toBe(32000)
    const swapped = forecastPlans(example({ plans: [b, a] }))
    expect(swapped.plans.find((r) => r.id === 'b')?.status).toBe('fits')
    expect(swapped.plans.find((r) => r.id === 'a')?.status).toBe('short')
  })

  it('a plan takes early what the later months can not give (a higher plan starts later)', () => {
    // From March plan A takes 20 000 of the 30 000: plan B needs 40 000 by March, so it takes 30 000 in February.
    const a = plan({ id: 'a', amount: 100000, startMonth: '2027-03', deadline: '2027-07' })
    const b = plan({ id: 'b', amount: 40000, startMonth: '2027-02', deadline: '2027-03' })
    const c = example({ settings: { incomeMode: 'own', incomeOwn: 72000 }, plans: [a, b] })
    const f = forecastPlans(c)
    expect(f.plans.map((r) => r.status)).toEqual(['fits', 'fits'])
    const feb = f.months.find((m) => m.month === '2027-02')!
    expect(feb.plans.find((x) => x.id === 'b')?.native).toBe(30000)
  })

  it('earning more covers the plans above first', () => {
    const a = plan({ id: 'a', amount: 80000, deadline: '2027-04' })
    const b = plan({ id: 'b', amount: 8000, deadline: '2027-04' })
    const f = forecastPlans(example({ plans: [a, b] }))
    expect(f.plans.map((r) => r.status)).toEqual(['short', 'short'])
    // A needs 20 000 a month (2 000 more), B 2 000 on top of it.
    const c = example({ plans: [a, b] })
    expect(planOptions(c, 'a')!.earnMore).toBe(2000)
    expect(planOptions(c, 'b')!.earnMore).toBe(4000)
  })
})

describe('debts inside the plans', () => {
  it('an installment ending mid-plan frees its payment for the months after', () => {
    const inst = debt({
      id: 'inst',
      kind: 'installment',
      balance: 9000,
      minPayment: 3000,
      paymentsLeft: 3,
      startAt: NOW,
      required: 3000
    })
    const f = forecastPlans(
      ctx({
        settings: { incomeMode: 'own', incomeOwn: 20000 },
        debts: [inst],
        plans: [plan({ amount: 100000, startMonth: '2026-12', deadline: '2027-05' })]
      })
    )
    expect(f.months.slice(0, 5).map((m) => m.debts)).toEqual([3000, 3000, 3000, 0, 0])
    expect(f.months.slice(0, 5).map((m) => m.free)).toEqual([17000, 17000, 17000, 20000, 20000])
    const closed = f.months[2].events.find((e) => e.kind === 'closed')
    expect(closed).toMatchObject({ debtId: 'inst', amount: 3000 })
    // 17 000 × 3 + 20 000 × 3 = 111 000 ≥ 100 000.
    expect(f.plans[0].status).toBe('fits')
  })

  it('a debt with only a due date is put aside in equal parts up to it, as a requirement', () => {
    const friend = debt({
      id: 'f',
      kind: 'plain',
      balance: 9000,
      dueAt: day(2027, 2, 20),
      payDay: null
    })
    const f = forecastPlans(
      ctx({ settings: { incomeMode: 'own', incomeOwn: 20000 }, debts: [friend] })
    )
    expect(f.months.slice(0, 4).map((m) => m.debts)).toEqual([3000, 3000, 3000, 0])
    expect(f.months[2].events.map((e) => e.kind)).toEqual(['due', 'closed'])
  })

  it('an overdue debt is required in full right away', () => {
    const friend = debt({
      id: 'f',
      kind: 'plain',
      balance: 9000,
      dueAt: day(2026, 10, 1),
      payDay: null
    })
    const f = forecastPlans(
      ctx({ settings: { incomeMode: 'own', incomeOwn: 20000 }, debts: [friend] })
    )
    expect(f.months[0].debts).toBe(9000)
  })

  it('a payoff plan pays extra on top of the minimums and closes the debts by the deadline', () => {
    const card = debt({
      id: 'card',
      kind: 'card',
      balance: 20000,
      rate: 3,
      ratePeriod: 'month',
      minPercent: 5,
      required: 1000
    })
    const loan = debt({ id: 'loan', balance: 10000, minPayment: 1000, required: 1000 })
    const p = plan({ id: 'pay', kind: 'payoff', startMonth: '2026-12', deadline: '2027-01' })
    const f = forecastPlans(
      ctx({ settings: { incomeMode: 'own', incomeOwn: 40000 }, debts: [card, loan], plans: [p] })
    )
    const r = f.plans[0]
    expect(r.status).toBe('fits')
    expect(r.debts.every((d) => d.closesAt !== null && d.closesAt <= '2027-01')).toBe(true)
    expect(r.debts.every((d) => d.leftAtDeadline === 0)).toBe(true)
    expect(r.monthly).toBeGreaterThan(0)
    // After both close nothing is required any more.
    expect(f.months.at(-1)!.debts).toBe(0)
  })

  it('«by deadline» sends extra money to the nearest deadline (grace end counts), «by rate» to the dearest', () => {
    const card = debt({
      id: 'card',
      kind: 'card',
      balance: 30000,
      rate: 2,
      ratePeriod: 'month',
      minPercent: 5,
      graceUntil: day(2027, 1, 20),
      required: 1500
    })
    const loan = debt({
      id: 'loan',
      balance: 30000,
      rate: 60,
      ratePeriod: 'year',
      minPayment: 1500,
      required: 1500
    })
    const base = { settings: { incomeMode: 'own' as const, incomeOwn: 13000 }, debts: [card, loan] }
    const extraOn = (order: 'deadline' | 'rate'): string[] => {
      const p = plan({
        kind: 'payoff',
        debtOrder: order,
        startMonth: '2026-12',
        deadline: '2027-12'
      })
      const f = forecastPlans(ctx({ ...base, plans: [p] }))
      return f.months[0].extraPaid.filter((x) => x.amount > 0).map((x) => x.id)
    }
    expect(extraOn('deadline')[0]).toBe('card')
    expect(extraOn('rate')[0]).toBe('loan')
  })

  it('without enough money says which debts close and what remains', () => {
    const a = debt({
      id: 'a',
      balance: 5000,
      minPayment: 500,
      required: 500,
      dueAt: day(2027, 1, 10)
    })
    const b = debt({ id: 'b', balance: 50000, minPayment: 500, required: 500 })
    const p = plan({ kind: 'payoff', startMonth: '2026-12', deadline: '2027-01' })
    const r = forecastPlans(
      ctx({ settings: { incomeMode: 'own', incomeOwn: 12000 }, debts: [a, b], plans: [p] })
    ).plans[0]
    expect(r.status).toBe('short')
    expect(r.debts.find((d) => d.id === 'a')?.leftAtDeadline).toBe(0)
    expect(r.debts.find((d) => d.id === 'b')!.leftAtDeadline).toBeGreaterThan(0)
    expect(r.reachedAt).not.toBeNull()
    expect(
      planOptions(
        ctx({ settings: { incomeMode: 'own', incomeOwn: 12000 }, debts: [a, b], plans: [p] }),
        p.id
      )!.earnMore
    ).toBeGreaterThan(0)
  })

  it('money owed to me is never counted as income', () => {
    const p = plan({ amount: 200000 })
    const withOwed = example({
      plans: [p],
      owed: [{ id: 'o', title: 'Олег', balance: 50000, currency: 'UAH', dueAt: null }]
    })
    expect(forecastPlans(withOwed).plans[0].breakdown?.income).toBe(60000)
  })

  it('a payoff plan with nothing to pay says so', () => {
    const p = plan({ kind: 'payoff', debtIds: ['gone'] })
    expect(
      forecastPlans(ctx({ settings: { incomeMode: 'own', incomeOwn: 1000 }, plans: [p] })).plans[0]
        .status
    ).toBe('nothing')
  })
})

describe('currencies: two rates, same currency first', () => {
  const usdLoan = (): PlanDebt =>
    debt({ id: 'usd', currency: 'USD', balance: 1000, minPayment: 100, required: 100 })

  it('a USD minimum is bought with hryvnias at the buying rate; the spread is shown as exchange', () => {
    const f = forecastPlans(
      ctx({
        settings: {
          incomeMode: 'own',
          incomeOwn: 50000,
          rates: [{ currency: 'USD', sell: 41, buy: 42 }]
        },
        debts: [usdLoan()]
      })
    )
    const m = f.months[0]
    expect(m.free).toBe(45800)
    expect(m.debts).toBe(4100)
    expect(m.exchange).toBe(-100)
    expect(m.bought).toEqual({ USD: 100 })
  })

  it('USD income pays the USD debt without exchange; only the rest is sold', () => {
    const f = forecastPlans(
      ctx({
        settings: {
          incomeMode: 'own',
          incomeOwn: 10000,
          rates: [{ currency: 'USD', sell: 41, buy: 42 }]
        },
        regularIncomes: [
          {
            id: 'r',
            title: 'Контракт',
            amount: 500,
            currency: 'USD',
            ...MONTHLY,
            day: 5,
            active: true,
            startedAt: null
          }
        ],
        debts: [usdLoan()],
        plans: [plan({ amount: 20000, startMonth: '2026-12', deadline: '2026-12' })]
      })
    )
    const m = f.months[0]
    expect(m.bought).toEqual({})
    expect(m.exchange).toBe(0)
    // 10 000 ₴ + (500 − 100) $ × 41.
    expect(m.free).toBe(26400)
    expect(m.sold.USD).toBeGreaterThan(0)
  })

  it('a USD payoff plan closes the debt with hryvnias; the rate risk is the dollars bought', () => {
    const p = plan({ id: 'pay', kind: 'payoff', startMonth: '2026-12', deadline: '2027-02' })
    const f = forecastPlans(
      ctx({
        settings: {
          incomeMode: 'own',
          incomeOwn: 50000,
          rates: [{ currency: 'USD', sell: 41, buy: 42 }]
        },
        debts: [usdLoan()],
        plans: [p]
      })
    )
    const r = f.plans[0]
    expect(r.status).toBe('fits')
    expect(r.currency).toBe('UAH')
    expect(r.target).toBe(42000)
    expect(r.fx).toEqual([{ currency: 'USD', net: 1000 }])
  })

  it('no rate — nothing is counted, never 1:1; the buying rate defaults to the selling one, that to the last withdrawal', () => {
    const missing = forecastPlans(
      ctx({
        settings: { incomeMode: 'own', incomeOwn: 1000 },
        debts: [usdLoan()],
        plans: [plan({ amount: 10 })]
      })
    )
    expect(missing.missingRates).toEqual(['USD'])
    expect(missing.plans[0].status).toBe('needs-rate')
    expect(missing.months).toEqual([])

    // The selling rate comes from the last withdrawal; the buying one never does: a dollar debt needs it set.
    const fromWithdrawal = forecastPlans(
      ctx({
        settings: { incomeMode: 'own', incomeOwn: 1000 },
        debts: [usdLoan()],
        lastRates: [{ currency: 'USD', rate: 40.5, at: NOW }]
      })
    )
    expect(fromWithdrawal.missingRates).toEqual(['USD'])
    expect(fromWithdrawal.rates[0]).toMatchObject({
      sell: 40.5,
      buy: null,
      sellFrom: 'withdrawal',
      needsBuy: true
    })
    // Income in dollars only is sold: no buying rate is asked for.
    const incomeOnly = forecastPlans(
      ctx({
        regularIncomes: [
          {
            id: 'r',
            title: 'Контракт',
            amount: 500,
            currency: 'USD',
            ...MONTHLY,
            day: 5,
            active: true,
            startedAt: null
          }
        ],
        lastRates: [{ currency: 'USD', rate: 40.5, at: NOW }]
      })
    )
    expect(incomeOnly.missingRates).toEqual([])
    expect(incomeOnly.months[0].income).toBe(20250)
  })

  it('a USD saving plan counts in dollars', () => {
    const p = plan({ amount: 1000, currency: 'USD', startMonth: '2026-12', deadline: '2027-03' })
    const f = forecastPlans(
      ctx({
        settings: {
          incomeMode: 'own',
          incomeOwn: 50000,
          rates: [{ currency: 'USD', sell: 40, buy: 42 }]
        },
        plans: [p]
      })
    )
    const r = f.plans[0]
    expect(r.currency).toBe('USD')
    expect(r.monthly).toBe(250)
    expect(f.months[0].plans[0]).toMatchObject({ native: 250, base: 10500 })
    expect(r.status).toBe('fits')
  })
})

describe('income forecast', () => {
  const hist = (contracts: number[], oneOff: number[] = []): PlanContext['incomeHistory'] =>
    contracts.map((c, i) => ({
      month: `2026-${String(6 + i).padStart(2, '0')}`,
      contracts: c ? { USD: c } : {},
      oneOff: oneOff[i] ? { UAH: oneOff[i] } : {}
    }))

  it('median of 6 full months, contract income less the average withdrawal fee', () => {
    const i = forecastIncome(
      ctx({
        incomeHistory: hist([1000, 0, 2000, 1500, 500, 3000]),
        withdrawalFees: [{ currency: 'USD', share: 0.02 }]
      }),
      (c) => (c === 'USD' ? 40 : 1)
    )
    expect(i.used).toBe('median')
    // 980, 0, 1960, 1470, 490, 2940 $ → the middle two months: (980 + 1470) / 2.
    expect(i.other).toEqual({ USD: 1225 })
    expect(i.fees).toEqual([{ currency: 'USD', share: 0.02 }])
  })

  it('the median is of monthly totals: money of two currencies is never counted twice', () => {
    // September $1 000; October $1 000 + 40 000 ₴; November 40 000 ₴. At 40 ₴: 40k, 80k, 40k → the median is 40 000 ₴.
    const c = ctx({
      incomeHistory: [
        { month: '2026-09', contracts: { USD: 1000 }, oneOff: {} },
        { month: '2026-10', contracts: { USD: 1000 }, oneOff: { UAH: 40000 } },
        { month: '2026-11', contracts: {}, oneOff: { UAH: 40000 } }
      ]
    })
    const i = forecastIncome(c, (x) => (x === 'USD' ? 40 : 1))
    expect(i.months.map((m) => m.total)).toEqual([40000, 80000, 40000])
    expect(i.other).toEqual({ UAH: 40000 })
    // Without a dollar rate the forecast asks for it.
    expect(forecastPlans(c).missingRates).toEqual(['USD'])
  })

  it('«last month» takes the last full month; regular incomes are never inside', () => {
    const c = ctx({ settings: { incomeMode: 'last' }, incomeHistory: hist([1000, 2000, 3000]) })
    expect(forecastIncome(c).other).toEqual({ USD: 3000 })
  })

  it('with fewer than 3 full months only the own sum counts', () => {
    const c = ctx({
      settings: { incomeMode: 'median', incomeOwn: null },
      incomeHistory: hist([1000, 2000])
    })
    const i = forecastIncome(c)
    expect(i.used).toBe('own')
    expect(i.ownMissing).toBe(true)
    expect(i.other).toEqual({})
  })
})

describe('suggestions from history', () => {
  const months = ['2026-09', '2026-10', '2026-11']
  it('living records above the limit three months running suggest a new limit; nothing is changed', () => {
    const c = ctx({
      livingLimits: [{ id: 'g', category: 'groceries', currency: 'UAH', amount: 7000 }],
      livingHistory: months.map((m, i) => ({
        month: m,
        spent: [{ category: 'groceries', currency: 'UAH', amount: [9000, 9450, 8800][i] }]
      }))
    })
    expect(livingSuggestions(c)).toMatchObject([{ limitId: 'g', typical: 9000, suggested: 9000 }])
    // One month inside the limit — no suggestion.
    c.livingHistory[1].spent[0].amount = 6900
    expect(livingSuggestions(c)).toEqual([])
    // Not written down at all — no suggestion either.
    c.livingHistory.forEach((h) => (h.spent = []))
    expect(livingSuggestions(c)).toEqual([])
  })

  it('other spending: median per currency with the main categories', () => {
    const c = ctx({
      otherHistory: months.map((m, i) => ({
        month: m,
        spent: [
          { category: 'connects', currency: 'USD', amount: [30, 45, 15][i] },
          { category: 'hardware', currency: 'UAH', amount: [0, 12000, 0][i] }
        ]
      }))
    })
    const s = otherSuggestions(c)
    expect(s.find((x) => x.currency === 'USD')).toMatchObject({
      typical: 30,
      categories: [{ category: 'connects' }]
    })
    // A one-off purchase is not a typical month.
    expect(s.find((x) => x.currency === 'UAH')).toBeUndefined()
  })
})

describe('edges', () => {
  it('no free money: deficit is said, the plan is short and never reached', () => {
    const p = plan({ amount: 10000 })
    const f = forecastPlans(
      ctx({
        settings: { incomeMode: 'own', incomeOwn: 1000 },
        livingLimits: [{ id: 'l', category: 'housing', currency: 'UAH', amount: 5000 }],
        plans: [p]
      })
    )
    expect(f.deficit).toEqual({ month: '2026-12', amount: 4000 })
    expect(f.plans[0].status).toBe('short')
    expect(f.plans[0].reachedAt).toBeNull()
    expect(f.months.length).toBe(HORIZON_MAX)
  })

  it('a deadline already behind is «past» with the realistic month', () => {
    const p = plan({ amount: 30000, startMonth: '2026-06', deadline: '2026-10' })
    const r = forecastPlans(example({ plans: [p] })).plans[0]
    expect(r.status).toBe('past')
    expect(r.months).toBe(0)
    expect(r.start).toBe('2026-12')
    expect(r.reachedAt).toBe('2027-01')
  })

  it('already saved enough is «done»; contradicting fields are «invalid» and take no money', () => {
    const done = plan({ amount: 1000, saved: 1500 })
    const bad = plan({ amount: 1000, startMonth: '2027-05', deadline: '2027-01' })
    const f = forecastPlans(example({ plans: [done, bad] }))
    expect(f.plans.map((r) => r.status)).toEqual(['done', 'invalid'])
    expect(f.plans[1].problem).toBe(planProblem(bad))
  })

  it('a cushion of N months of mandatory spending', () => {
    const p = plan({ kind: 'cushion', cushionMonths: 3, deadline: '2027-12' })
    const r = forecastPlans(example({ plans: [p] })).plans[0]
    // 3 × (15 000 + 22 000 + 5 000).
    expect(r.target).toBe(126000)
    expect(r.currency).toBe('UAH')
    expect(r.status).toBe('fits')
  })

  it('a cushion counts a monthly payment that started after its day in its first month (billed the month after)', () => {
    const p = plan({ kind: 'cushion', cushionMonths: 3, deadline: '2027-12' })
    const c = example({ plans: [p] })
    // The cushion starts in January: a payment started on 10 January with the 5th as its day — first paid on
    // 5 February, but a monthly cost all the same.
    c.regularPayments.push({
      ...c.regularPayments[0],
      id: 'late',
      amount: 1000,
      startedAt: day(2027, 1, 10),
      billingDay: 5
    })
    const f = forecastPlans(c)
    expect(f.months.find((m) => m.month === '2027-01')!.regular).toBe(15000)
    expect(f.months.find((m) => m.month === '2027-02')!.regular).toBe(16000)
    // 3 × (15 000 + 1 000 + 22 000 + 5 000): not the smaller month the bill skipped.
    expect(f.plans[0].target).toBe(129000)
  })

  it('huge sums stay finite and stop at the horizon', () => {
    const p = plan({ amount: 100_000_000, deadline: '2027-02' })
    const loan = debt({
      balance: 100_000_000,
      rate: 1000,
      ratePeriod: 'year',
      minPayment: 1,
      required: 1
    })
    const t = Date.now()
    const f = forecastPlans(
      ctx({ settings: { incomeMode: 'own', incomeOwn: 1 }, debts: [loan], plans: [p] })
    )
    expect(Date.now() - t).toBeLessThan(5000)
    expect(f.months.length).toBeLessThanOrEqual(HORIZON_MAX)
    expect(f.months.every((m) => Number.isFinite(m.free))).toBe(true)
    expect(f.plans[0].status).toBe('short')
    expect(f.plans[0].reachedAt).toBeNull()
  })
})

describe('review: no money that does not exist', () => {
  it('a month short of money is carried: later months cover it before any plan (hand-checked)', () => {
    // Income 30 000; a friend's 100 000 overdue → December −70 000. January and February pay it off (30 000 each),
    // March 10 000 more — then 20 000 in March and 30 000 in April for the plan: 50 000 of 100 000.
    const friend = debt({
      id: 'f',
      kind: 'plain',
      balance: 100000,
      dueAt: day(2026, 10, 1),
      payDay: null
    })
    const p = plan({ id: 'p', amount: 100000, startMonth: '2026-12', deadline: '2027-04' })
    const c = ctx({
      settings: { incomeMode: 'own', incomeOwn: 30000 },
      debts: [friend],
      plans: [p]
    })
    const f = forecastPlans(c)
    expect(f.months.slice(0, 5).map((m) => [m.free, m.covered, m.owed])).toEqual([
      [-70000, 0, 70000],
      [30000, 30000, 40000],
      [30000, 30000, 10000],
      [30000, 10000, 0],
      [30000, 0, 0]
    ])
    const r = f.plans[0]
    expect(r.status).toBe('short')
    expect(r.byDeadline).toBe(50000)
    expect(r.achievable).toBe(50000)
    expect(r.shortfall).toBe(50000)
  })

  it('a known shortfall ahead is put aside first (hand-checked)', () => {
    // Income 35 000, living 18 000, a debt of 50 000 with a 2 000 minimum, due 20 February: free 15 000 in December
    // and January, −29 000 in February. 14 000 is put aside in December, 15 000 in January — the plan gets 1 000;
    // March and April give 17 000 each. 35 000 of 40 000 by April.
    const d = debt({
      id: 'd',
      kind: 'plain',
      balance: 50000,
      minPayment: 2000,
      required: 2000,
      dueAt: day(2027, 2, 20)
    })
    const p = plan({ id: 'p', amount: 40000, startMonth: '2026-12', deadline: '2027-04' })
    const f = forecastPlans(
      ctx({
        settings: { incomeMode: 'own', incomeOwn: 35000 },
        livingLimits: [{ id: 'l', category: 'groceries', currency: 'UAH', amount: 18000 }],
        debts: [d],
        plans: [p]
      })
    )
    expect(f.months.slice(0, 5).map((m) => [m.free, m.reserve])).toEqual([
      [15000, 14000],
      [15000, 15000],
      [-29000, -29000],
      [17000, 0],
      [17000, 0]
    ])
    expect(f.months.slice(0, 5).map((m) => m.owed)).toEqual([0, 0, 0, 0, 0])
    expect(f.plans[0].status).toBe('short')
    expect(f.plans[0].byDeadline).toBe(35000)
  })

  it('a debt due this month is due whole, minimum or not', () => {
    const d = debt({
      id: 'd',
      kind: 'other',
      balance: 50000,
      minPayment: 2000,
      required: 2000,
      dueAt: day(2026, 12, 15)
    })
    const f = forecastPlans(ctx({ settings: { incomeMode: 'own', incomeOwn: 100000 }, debts: [d] }))
    expect(f.months[0].debts).toBe(50000)
  })

  it('this month counts only what is still ahead; a payment made this month brings no second interest', () => {
    // 16 December: 16 of 31 days left. Own forecast 31 000 → 16 000; the salary is received, rent is paid; groceries
    // 10 000 with 4 000 spent → 6 000; a card paid for December has no December interest left.
    const now = new Date(2026, 11, 16, 0).getTime()
    const card = debt({
      id: 'c',
      kind: 'card',
      balance: 10000,
      rate: 3,
      ratePeriod: 'month',
      minPercent: 5,
      required: 500,
      paidThisMonth: 500
    })
    const f = forecastPlans(
      ctx({
        now,
        settings: { incomeMode: 'own', incomeOwn: 31000 },
        regularIncomes: [
          {
            id: 's',
            title: 'Зарплата',
            amount: 40000,
            currency: 'UAH',
            ...MONTHLY,
            day: 5,
            active: true,
            startedAt: null
          }
        ],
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
        livingLimits: [{ id: 'g', category: 'groceries', currency: 'UAH', amount: 10000 }],
        debts: [card],
        current: {
          receivedRegular: [{ id: 's', key: '2026-12' }],
          paidRegular: ['rent'],
          livingSpent: [{ category: 'groceries', currency: 'UAH', amount: 4000 }]
        }
      })
    )
    const m = f.months[0]
    expect([m.income, m.regular, m.living, m.debts, m.free]).toEqual([16000, 0, 6000, 0, 10000])
    expect(f.months[0].debtBalances[0].balance).toBe(10000)
    // January is a whole month again: interest on 10 000 at 3 % = 300, the minimum 5 % = 500.
    expect(f.months[1].income).toBe(71000)
    expect(f.months[1].debts).toBe(500)
  })

  it('a cushion of N months counts whole months even when it starts today', () => {
    const now = new Date(2026, 11, 16, 0).getTime()
    const p = plan({
      kind: 'cushion',
      cushionMonths: 2,
      startMonth: '2026-12',
      deadline: '2027-12'
    })
    const r = forecastPlans(
      ctx({
        now,
        settings: { incomeMode: 'own', incomeOwn: 50000 },
        livingLimits: [{ id: 'g', category: 'groceries', currency: 'UAH', amount: 10000 }],
        current: {
          receivedRegular: [],
          paidRegular: [],
          livingSpent: [{ category: 'groceries', currency: 'UAH', amount: 8000 }]
        },
        plans: [p]
      })
    ).plans[0]
    expect(r.target).toBe(20000)
  })

  it('achieved stays achieved after its deadline; a deadline past 20 years is refused', () => {
    const done = plan({ amount: 1000, saved: 1000, startMonth: '2026-06', deadline: '2026-10' })
    const edge = plan({ amount: 1000, deadline: '2046-11' })
    const far = plan({ amount: 1000, deadline: '2046-12' })
    const f = forecastPlans(example({ plans: [done, edge, far] }))
    expect(f.plans.map((r) => r.status)).toEqual(['done', 'fits', 'invalid'])
    expect(f.plans[2].problem).toMatch(/20 років/)
  })

  it('a payoff plan takes early what later months can not give; the offered deadline really fits', () => {
    // 15 000 free; from February plan A (higher) takes 10 000. A 40 000 debt: December 15 000, January 15 000,
    // February 5 000, March 5 000 → closed in March.
    const loan = debt({ id: 'l', kind: 'plain', balance: 40000, payDay: null })
    const a = plan({ id: 'a', amount: 100000, startMonth: '2027-02', deadline: '2027-11' })
    const byMarch = plan({ id: 'm', kind: 'payoff', startMonth: '2026-12', deadline: '2027-03' })
    const base = { settings: { incomeMode: 'own' as const, incomeOwn: 15000 }, debts: [loan] }
    const fits = forecastPlans(ctx({ ...base, plans: [a, byMarch] }))
    expect(fits.plans.map((r) => r.status)).toEqual(['fits', 'fits'])
    const byFeb = plan({ id: 'b', kind: 'payoff', startMonth: '2026-12', deadline: '2027-02' })
    const c = ctx({ ...base, plans: [a, byFeb] })
    expect(forecastPlans(c).plans[1].status).toBe('short')
    const o = planOptions(c, 'b')!
    expect(o.deadline).toBe('2027-03')
    expect(
      forecastPlans(ctx({ ...base, plans: [a, { ...byFeb, deadline: o.deadline! }] })).plans[1]
        .status
    ).toBe('fits')
  })

  it('a debt that grows under its minimum is said', () => {
    const d = debt({
      id: 'g',
      title: 'Кредитка',
      kind: 'card',
      balance: 100000,
      rate: 5,
      ratePeriod: 'month',
      minPayment: 1000,
      required: 1000
    })
    const f = forecastPlans(
      ctx({
        settings: { incomeMode: 'own', incomeOwn: 50000 },
        debts: [d],
        plans: [plan({ amount: 1000 })]
      })
    )
    expect(f.growing).toEqual([{ id: 'g', title: 'Кредитка' }])
    expect(f.plans[0].status).toBe('fits')
  })
})

const salary = (amount = 40000): PlanContext['regularIncomes'][number] => ({
  id: 's',
  title: 'Зарплата',
  amount,
  currency: 'UAH',
  ...MONTHLY,
  day: 5,
  active: true,
  startedAt: null
})
const rent = (
  amount = 15000,
  currency: 'UAH' | 'USD' = 'UAH',
  id = 'rent'
): PlanContext['regularPayments'][number] => ({
  id,
  title: 'Оренда',
  amount,
  currency,
  period: 'monthly',
  essential: true,
  startedAt: null,
  billingDay: 1,
  billingMonth: 0
})

describe('the safety margin is a reserve, not a bill', () => {
  // 30 December: the salary received, rent paid, the whole grocery limit spent — nothing is ahead this month.
  const settled = (margin: number, plans: Plan[] = []): PlanContext =>
    ctx({
      now: new Date(2026, 11, 30, 0).getTime(),
      settings: { incomeMode: 'own', incomeOwn: 0, margin },
      regularIncomes: [salary()],
      regularPayments: [rent()],
      livingLimits: [{ id: 'g', category: 'groceries', currency: 'UAH', amount: 10000 }],
      current: {
        receivedRegular: [{ id: 's', key: '2026-12' }],
        paidRegular: ['rent'],
        livingSpent: [{ category: 'groceries', currency: 'UAH', amount: 10000 }]
      },
      plans
    })

  it('nothing ahead: no shortfall, no warning; next month it comes out of the plans’ money only (hand-checked)', () => {
    const p = plan({ id: 'p', amount: 30000, startMonth: '2027-01', deadline: '2027-03' })
    const f = forecastPlans(settled(1000, [p]))
    expect([f.months[0].free, f.months[0].margin, f.months[0].owed]).toEqual([0, 0, 0])
    expect(f.deficit).toBeNull()
    // January: 40 000 − 15 000 − 10 000 = 15 000 free; the margin takes 1 000 of it, the plan may have 14 000.
    expect(f.months[1]).toMatchObject({ free: 15000, covered: 0, owed: 0, margin: 1000 })
    expect(f.plans[0].breakdown).toMatchObject({ free: 15000, margin: 1000, available: 14000 })
    expect(f.plans[0].status).toBe('fits')
  })

  it('the current month takes the share of the days left', () => {
    // 16 December: 16 of 31 days. Own income 31 000 → 16 000 ahead; a margin of 3 100 → 1 600.
    const f = forecastPlans(
      ctx({
        now: new Date(2026, 11, 16, 0).getTime(),
        settings: { incomeMode: 'own', incomeOwn: 31000, margin: 3100 }
      })
    )
    expect([f.months[0].free, f.months[0].margin, f.months[0].left]).toEqual([16000, 1600, 14400])
    expect(f.months[1].margin).toBe(3100)
  })

  it('a shortfall is covered before the margin: it never lasts longer because of it (hand-checked)', () => {
    // The overdue friend's 100 000 with 30 000 a month, as above, and a margin of 5 000: the shortfall is paid off
    // exactly as without a margin; the margin starts in March from what is left — March 15 000, April 25 000.
    const friend = debt({
      id: 'f',
      kind: 'plain',
      balance: 100000,
      dueAt: day(2026, 10, 1),
      payDay: null
    })
    const p = plan({ id: 'p', amount: 100000, startMonth: '2026-12', deadline: '2027-04' })
    const f = forecastPlans(
      ctx({
        settings: { incomeMode: 'own', incomeOwn: 30000, margin: 5000 },
        debts: [friend],
        plans: [p]
      })
    )
    expect(f.months.slice(0, 5).map((m) => [m.free, m.covered, m.owed, m.margin])).toEqual([
      [-70000, 0, 70000, 0],
      [30000, 30000, 40000, 0],
      [30000, 30000, 10000, 0],
      [30000, 10000, 0, 5000],
      [30000, 0, 0, 5000]
    ])
    expect(f.deficit).toEqual({ month: '2026-12', amount: 70000 })
    expect(f.plans[0].byDeadline).toBe(40000)
  })
})

describe('payoff: «Уже відкладено» goes into the debts at once', () => {
  const payoff = (
    saved: number,
    rest: Partial<PlanContext> = {},
    below: Plan[] = []
  ): PlanContext =>
    ctx({
      settings: { incomeMode: 'own', incomeOwn: 10000 },
      debts: [
        debt({ id: 'a', kind: 'plain', balance: 6000, payDay: null }),
        debt({ id: 'b', kind: 'plain', balance: 20000, payDay: null })
      ],
      plans: [
        plan({
          id: 'pay',
          kind: 'payoff',
          debtOrder: 'balance',
          startMonth: '2026-12',
          deadline: '2027-01',
          saved
        }),
        ...below
      ],
      ...rest
    })

  it('in the plan’s order, in its first month; the rest comes from free money (hand-checked)', () => {
    // 26 000 of debts, 10 000 free a month: short without it. 8 000 put aside closes «a» (6 000) and leaves 18 000 on
    // «b» — 9 000 a month over December and January.
    expect(forecastPlans(payoff(0)).plans[0].status).toBe('short')
    const f = forecastPlans(payoff(8000))
    const r = f.plans[0]
    expect(r.status).toBe('fits')
    expect([r.savedUsed, r.savedExcess]).toEqual([8000, 0])
    // A whole-unit search that stops within 0,2 %.
    expect(r.monthly).toBeGreaterThanOrEqual(9000)
    expect(r.monthly).toBeLessThanOrEqual(9018)
    expect(f.months[0].plans[0]).toMatchObject({ saved: 8000, base: r.monthly })
    expect(f.months[0].extraPaid).toEqual([
      { id: 'a', amount: 6000 },
      { id: 'b', amount: 2000 + r.monthly }
    ])
    expect(r.debts.map((d) => d.closesAt)).toEqual(['2026-12', '2027-01'])
    // The money put aside never counts as the month's free money.
    expect(f.months[0].free).toBe(10000)
  })

  it('more than the debts need is said, and no other plan gets it', () => {
    const save = plan({ id: 'car', amount: 100000, startMonth: '2026-12', deadline: '2027-12' })
    const f = forecastPlans(payoff(30000, {}, [save]))
    const r = f.plans[0]
    expect(r).toMatchObject({ status: 'fits', savedUsed: 26000, savedExcess: 4000, monthly: 0 })
    expect(r.reachedAt).toBe('2026-12')
    // The plan below gets the month's 10 000 — not a hryvnia of the 4 000 left over.
    expect(f.months[0].plans.find((x) => x.id === 'car')).toMatchObject({ available: 10000 })
  })

  it('a debt in dollars is bought at the buying rate; the rate risk counts it', () => {
    const f = forecastPlans(
      payoff(5000, {
        settings: {
          ...DEFAULT_PLAN_SETTINGS,
          incomeMode: 'own',
          incomeOwn: 10000,
          rates: [{ currency: 'USD', sell: 41, buy: 42 }]
        },
        debts: [debt({ id: 'u', kind: 'plain', currency: 'USD', balance: 100, payDay: null })]
      })
    )
    const r = f.plans[0]
    // $100 × 42 = 4 200 of the 5 000.
    expect([r.status, r.savedUsed, r.savedExcess]).toEqual(['fits', 4200, 800])
    expect(f.months[0].bought).toEqual({ USD: 100 })
    expect(r.fx).toEqual([{ currency: 'USD', net: 100 }])
  })
})

describe('«Гроші на витрати до кінця місяця»', () => {
  // 16 December: the salary 40 000 received; rent 15 000 not paid yet; groceries 10 000 with 4 000 spent. Nothing
  // else is ahead, so December needs 21 000 more than comes in.
  const mid = (settings: Partial<PlanSettings> = {}, plans: Plan[] = []): PlanContext =>
    ctx({
      now: new Date(2026, 11, 16, 0).getTime(),
      settings: { incomeMode: 'own', incomeOwn: 0, ...settings },
      regularIncomes: [salary()],
      regularPayments: [rent()],
      livingLimits: [{ id: 'g', category: 'groceries', currency: 'UAH', amount: 10000 }],
      current: {
        receivedRegular: [{ id: 's', key: '2026-12' }],
        paidRegular: [],
        livingSpent: [{ category: 'groceries', currency: 'UAH', amount: 4000 }]
      },
      plans
    })
  const car = (): Plan =>
    plan({ id: 'car', amount: 30000, startMonth: '2027-01', deadline: '2027-02' })

  it('without it the month’s shortfall eats the next months, even for a plan that starts next month', () => {
    const f = forecastPlans(mid({}, [car()]))
    expect(f.months.slice(0, 3).map((m) => [m.free, m.covered, m.owed])).toEqual([
      [-21000, 0, 21000],
      [15000, 15000, 6000],
      [15000, 6000, 0]
    ])
    expect(f.deficit).toEqual({ month: '2026-12', amount: 21000 })
    expect(f.plans[0]).toMatchObject({ status: 'short', byDeadline: 9000 })
  })

  it('covers only this month’s needs; what is left of it goes to no plan (hand-checked)', () => {
    const now = plan({ id: 'now', amount: 1000, startMonth: '2026-12', deadline: '2026-12' })
    const f = forecastPlans(
      mid({ inHand: [{ currency: 'UAH', amount: 25000 }], inHandMonth: '2026-12' }, [car(), now])
    )
    // 21 000 of the 25 000 covers December; the other 4 000 is not free money — the plan for December gets nothing.
    expect(f.months[0]).toMatchObject({ free: 0, inHand: 21000, owed: 0, left: 0 })
    expect(f.deficit).toBeNull()
    expect(f.plans.map((r) => r.status)).toEqual(['fits', 'short'])
    expect(f.months.slice(1, 3).map((m) => m.plans.find((x) => x.id === 'car')?.native)).toEqual([
      15000, 15000
    ])
    expect(f.inHand).toEqual([{ currency: 'UAH', amount: 25000 }])
  })

  it('set in an earlier month, it no longer counts', () => {
    const f = forecastPlans(
      mid({ inHand: [{ currency: 'UAH', amount: 25000 }], inHandMonth: '2026-11' }, [car()])
    )
    expect(f.months[0]).toMatchObject({ free: -21000, inHand: 0 })
    expect(f.inHand).toEqual([])
    expect(f.plans[0].status).toBe('short')
  })

  it('dollars in hand pay a dollar bill without exchange; too little leaves a real shortfall', () => {
    const c = mid({
      inHand: [
        { currency: 'USD', amount: 100 },
        { currency: 'UAH', amount: 5000 }
      ],
      inHandMonth: '2026-12',
      rates: [{ currency: 'USD', sell: 41, buy: 42 }]
    })
    c.regularPayments.push(rent(50, 'USD', 'host'))
    const m = forecastPlans(c).months[0]
    // $50 from the dollars; 21 000 ₴ − 5 000 ₴ − the other $50 sold at 41 (2 050) = 13 950 ₴ still short.
    expect(m.bought).toEqual({})
    expect(m.sold).toEqual({ USD: 50 })
    expect(m.exchange).toBe(0)
    expect(m.inHand).toBe(9100)
    expect([m.free, m.owed]).toEqual([-13950, 13950])
  })
})

/** A small seeded generator: the same scenarios every run. */
function rng(seed: number): () => number {
  let s = seed >>> 0
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0
    return s / 2 ** 32
  }
}

describe('properties over generated scenarios', () => {
  it('every offered option fits when applied; plans never get more than the money there is', () => {
    const rand = rng(7)
    const pick = <T>(xs: T[]): T => xs[Math.floor(rand() * xs.length)]
    const between = (a: number, b: number): number => Math.round(a + rand() * (b - a))
    const month = (n: number): string => {
      const d = new Date(2026, 11 + n, 1)
      return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
    }
    let options = 0
    let savedCases = 0
    let handCases = 0
    for (let n = 0; n < 40; n++) {
      const debts: PlanDebt[] = Array.from({ length: between(0, 3) }, (_, i) =>
        pick([
          () =>
            debt({
              id: `d${i}`,
              kind: 'plain',
              balance: between(5, 80) * 1000,
              payDay: null,
              dueAt: rand() < 0.5 ? day(2027, between(1, 8), 10) : null
            }),
          () =>
            debt({
              id: `d${i}`,
              kind: 'other',
              balance: between(5, 80) * 1000,
              rate: between(0, 40),
              minPayment: between(1, 5) * 1000,
              required: 1000
            }),
          () =>
            debt({
              id: `d${i}`,
              kind: 'card',
              balance: between(5, 50) * 1000,
              rate: 3,
              ratePeriod: 'month',
              minPercent: 5,
              required: 500,
              graceUntil: rand() < 0.5 ? day(2027, 2, 1) : null
            }),
          () =>
            debt({
              id: `d${i}`,
              kind: 'installment',
              balance: between(3, 30) * 1000,
              minPayment: between(1, 3) * 1000,
              paymentsLeft: between(2, 12),
              monthlyFee: rand() < 0.5 ? 100 : null,
              required: 1000
            })
        ])()
      )
      const plans: Plan[] = Array.from({ length: between(1, 3) }, (_, i) => {
        const start = between(0, 3)
        const kind = pick(['save', 'save', 'payoff', 'cushion'] as const)
        return plan({
          id: `p${n}-${i}`,
          kind,
          amount: kind === 'payoff' ? null : between(10, 300) * 1000,
          startMonth: month(start),
          deadline: month(start + between(0, 14)),
          saved: kind === 'payoff' && rand() < 0.5 ? between(1, 40) * 1000 : 0
        })
      })
      const limit = between(5, 30) * 1000
      const received = rand() < 0.5
      const c = ctx({
        // The 1st, the middle or the end of the month: what is still ahead of it differs.
        now: new Date(2026, 11, pick([1, 16, 30]), 0).getTime(),
        settings: {
          incomeMode: 'own',
          incomeOwn: between(10, 90) * 1000,
          margin: pick([0, 500, 1000, 3000]),
          ...(rand() < 0.5
            ? {
                inHand: [{ currency: 'UAH' as const, amount: between(1, 30) * 1000 }],
                inHandMonth: pick(['2026-12', '2026-12', '2026-11'])
              }
            : {})
        },
        regularIncomes: rand() < 0.5 ? [salary(between(10, 60) * 1000)] : [],
        livingLimits: [{ id: 'l', category: 'groceries', currency: 'UAH', amount: limit }],
        current: {
          receivedRegular: received ? [{ id: 's', key: '2026-12' }] : [],
          paidRegular: [],
          livingSpent: [
            { category: 'groceries', currency: 'UAH', amount: Math.round(limit * rand()) }
          ]
        },
        debts,
        plans
      })
      const f = forecastPlans(c)
      // Cumulative: what the plans and the margin got never exceeds the money the months had.
      let free = 0
      let given = 0
      for (const m of f.months) {
        free += m.free
        given += m.plans.reduce((a, x) => a + x.base, 0) + m.margin
        expect(given).toBeLessThanOrEqual(Math.max(0, free) + 0.05)
      }
      // A payoff plan's «Уже відкладено» is spent once: what went into the debts and what is left add up to it.
      for (const r of f.plans) {
        const used = f.months.reduce(
          (a, m) => a + (m.plans.find((x) => x.id === r.id)?.saved ?? 0),
          0
        )
        expect(used).toBeCloseTo(r.savedUsed, 1)
        if (r.savedUsed > 0) savedCases++
        if (r.kind === 'payoff' && r.status !== 'invalid')
          expect(r.savedUsed + r.savedExcess).toBeCloseTo(r.saved, 1)
      }
      // Money in hand only fills this month's shortfall: never past zero, never more than there is.
      const bare = forecastPlans({ ...c, settings: { ...c.settings, inHand: [] } })
      if (bare.months.length) {
        if (f.months[0].inHand > 0) handCases++
        expect(f.months[0].free).toBeLessThanOrEqual(Math.max(0, bare.months[0].free) + 0.05)
        expect(f.months[0].inHand).toBeLessThanOrEqual((f.inHand[0]?.amount ?? 0) + 0.05)
        expect(f.months[0].inHand).toBeLessThanOrEqual(Math.max(0, -bare.months[0].free) + 0.05)
      }
      // The margin never makes or deepens a shortfall: without payoff plans (which change the debts) the months are
      // the same with or without it.
      if (!plans.some((p) => p.kind === 'payoff')) {
        const noMargin = forecastPlans({ ...c, settings: { ...c.settings, margin: 0 } })
        // Compared as far as both go: with less for the plans the forecast may run longer.
        const span = Math.min(24, f.months.length, noMargin.months.length)
        const shape = (x: typeof f): number[][] =>
          x.months.slice(0, span).map((m) => [m.free, m.covered, m.owed, m.reserve])
        expect(shape(f)).toEqual(shape(noMargin))
      }
      for (const r of f.plans) {
        if (r.status !== 'short' && r.status !== 'past') continue
        const o = planOptions(c, r.id)
        if (!o) continue
        const apply = (patch: Partial<Plan>): string =>
          forecastPlans({
            ...c,
            plans: plans.map((p) => (p.id === r.id ? { ...p, ...patch } : p))
          }).plans.find((x) => x.id === r.id)!.status
        if (o.deadline) {
          options++
          expect(apply({ deadline: o.deadline })).toMatch(/fits|done/)
        }
        if (o.amount !== null) {
          options++
          expect(apply({ amount: o.amount })).toMatch(/fits|done/)
        }
      }
    }
    expect(options).toBeGreaterThan(10)
    // The new money paths are really walked.
    expect(savedCases).toBeGreaterThan(2)
    expect(handCases).toBeGreaterThan(2)
  }, 120_000)
})

describe('speed', () => {
  it('5 plans and 20 debts: the forecast and the options of one plan are quick', () => {
    const debts = Array.from({ length: 20 }, (_, i) =>
      debt({
        id: `d${i}`,
        kind: i % 2 ? 'card' : 'other',
        balance: 20000 + i * 1000,
        rate: 3,
        ratePeriod: 'month',
        minPercent: 5,
        minPayment: 1000,
        required: 1000
      })
    )
    const plans = [
      plan({ id: 'a', amount: 300000, deadline: '2027-12' }),
      plan({ id: 'b', kind: 'payoff', deadline: '2027-06' }),
      plan({ id: 'c', kind: 'cushion', cushionMonths: 3, deadline: '2028-06' }),
      plan({ id: 'd', amount: 50000, deadline: '2027-03' }),
      plan({ id: 'e', amount: 1000000, deadline: '2029-12' })
    ]
    const c = ctx({ settings: { incomeMode: 'own', incomeOwn: 150000 }, debts, plans })
    let t = performance.now()
    const f = forecastPlans(c)
    const forecastMs = performance.now() - t
    t = performance.now()
    const late = f.plans.find((r) => r.status === 'short')
    if (late) planOptions(c, late.id)
    const optionsMs = performance.now() - t
    console.log(`forecast ${forecastMs.toFixed(0)} ms, options ${optionsMs.toFixed(0)} ms`)
    expect(forecastMs).toBeLessThan(500)
  })
})

describe('re-review', () => {
  it('a shortfall after every deadline is still seen; an unrelated later plan changes nothing before it', () => {
    // Income 30 000, living 20 000, a loan of 80 000 (minimum 1 000) due 20 January 2028: January 2028 needs 79 000
    // minus what is put aside. The car plan (81 000 by August 2027) can't take the money that month will need.
    const loan = debt({
      id: 'l',
      kind: 'other',
      balance: 80000,
      minPayment: 1000,
      required: 1000,
      dueAt: day(2028, 1, 20)
    })
    const car = plan({ id: 'car', amount: 81000, startMonth: '2026-12', deadline: '2027-08' })
    const base = {
      settings: { incomeMode: 'own' as const, incomeOwn: 30000 },
      livingLimits: [
        { id: 'g', category: 'groceries' as const, currency: 'UAH' as const, amount: 20000 }
      ],
      debts: [loan]
    }
    const alone = forecastPlans(ctx({ ...base, plans: [car] }))
    expect(alone.months.at(-1)!.month >= '2028-01').toBe(true)
    expect(alone.plans[0].status).toBe('short')
    // A plan that takes nothing (already put aside) with a later deadline must not change the car's answer.
    const later = plan({
      id: 'later',
      amount: 1,
      saved: 1,
      startMonth: '2028-03',
      deadline: '2028-03'
    })
    const both = forecastPlans(ctx({ ...base, plans: [car, later] }))
    expect(both.plans[0]).toMatchObject({
      status: alone.plans[0].status,
      byDeadline: alone.plans[0].byDeadline,
      achievable: alone.plans[0].achievable
    })
  })

  it('a regular income whose day passed unmarked is not «still ahead»; the forecast says so', () => {
    const now = new Date(2026, 11, 31, 0).getTime()
    const f = forecastPlans(
      ctx({
        now,
        settings: { incomeMode: 'own', incomeOwn: 0 },
        regularIncomes: [
          {
            id: 's',
            title: 'Зарплата',
            amount: 48000,
            currency: 'UAH',
            ...MONTHLY,
            day: 5,
            active: true,
            startedAt: null
          },
          {
            id: 'b',
            title: 'Бонус',
            amount: 1000,
            currency: 'UAH',
            ...MONTHLY,
            day: 31,
            active: true,
            startedAt: null
          }
        ]
      })
    )
    expect(f.months[0].income).toBe(1000)
    expect(f.missedIncome).toEqual([{ id: 's', title: 'Зарплата', amount: 48000, currency: 'UAH' }])
  })

  it('a part of this month’s payment still charges the month’s interest', () => {
    const card = debt({
      id: 'c',
      kind: 'card',
      balance: 10000,
      rate: 3,
      ratePeriod: 'month',
      minPercent: 5,
      required: 500,
      paidThisMonth: 200
    })
    const f = forecastPlans(
      ctx({ settings: { incomeMode: 'own', incomeOwn: 50000 }, debts: [card] })
    )
    // 10 000 + 300 interest, 300 of the minimum still due.
    expect(f.months[0].debts).toBe(300)
    expect(f.months[0].debtBalances[0].balance).toBe(10000)
  })

  it('cutting not-essential payments is claimed enough only when a re-count says so', () => {
    const p = plan({ id: 'p', amount: 200000 })
    const c = example({ plans: [p] })
    c.regularPayments.push({
      id: 'tv',
      title: 'Netflix',
      amount: 400,
      currency: 'UAH',
      period: 'monthly',
      essential: false,
      startedAt: null,
      billingDay: 1,
      billingMonth: 0
    })
    expect(planOptions(c, 'p')!.cutsEnough).toBe(false)
    // Income 67 000 with Netflix 400 and a gym 7 000 (both not essential): free 17 600 of the 25 000 needed; without
    // them 25 000 — exactly enough.
    const rich = example({ settings: { incomeMode: 'own', incomeOwn: 67000 }, plans: [p] })
    rich.regularPayments.push(
      {
        id: 'tv',
        title: 'Netflix',
        amount: 400,
        currency: 'UAH',
        period: 'monthly',
        essential: false,
        startedAt: null,
        billingDay: 1,
        billingMonth: 0
      },
      {
        id: 'gym',
        title: 'Спортзал',
        amount: 7000,
        currency: 'UAH',
        period: 'monthly',
        essential: false,
        startedAt: null,
        billingDay: 1,
        billingMonth: 0
      }
    )
    expect(forecastPlans(rich).plans[0].status).toBe('short')
    expect(planOptions(rich, 'p')!.cutsEnough).toBe(true)
  })

  it('a payoff of 10 cards: the options take bounded time', () => {
    const cards = Array.from({ length: 10 }, (_, i) =>
      debt({
        id: `k${i}`,
        kind: 'card',
        balance: 30000 + i * 5000,
        rate: 3,
        ratePeriod: 'month',
        minPercent: 5,
        required: 1500,
        graceUntil: i % 2 ? day(2027, 3, 1) : null
      })
    )
    const c = ctx({
      settings: { incomeMode: 'own', incomeOwn: 40000 },
      debts: cards,
      plans: [plan({ id: 'pay', kind: 'payoff', startMonth: '2026-12', deadline: '2027-04' })]
    })
    const t = performance.now()
    planOptions(c, 'pay')
    const ms = performance.now() - t
    console.log(`payoff of 10 cards: options ${ms.toFixed(0)} ms`)
    expect(ms).toBeLessThan(5000)
  })
})

describe('weekly and daily regular incomes, occurrence by occurrence', () => {
  const weekly = (
    extra: Partial<PlanContext['regularIncomes'][number]> = {}
  ): PlanContext['regularIncomes'][number] => ({
    id: 'w',
    title: 'Підробіток',
    amount: 1000,
    currency: 'UAH',
    ...MONTHLY,
    period: 'week',
    day: 1,
    weekday: 1,
    active: true,
    startedAt: null,
    ...extra
  })

  it('each month gets its own number of Mondays; a received one is not counted again this month', () => {
    const f = forecastPlans(
      ctx({
        settings: { incomeMode: 'own', incomeOwn: 0 },
        regularIncomes: [weekly()],
        current: {
          receivedRegular: [{ id: 'w', key: '2026-12-07' }],
          paidRegular: [],
          livingSpent: []
        }
      })
    )
    const income = Object.fromEntries(f.months.map((m) => [m.month, m.income]))
    // December: 7, 14, 21, 28 — the 7th received already; January and February 4, March 2027 5.
    expect(income['2026-12']).toBe(3000)
    expect(income['2027-01']).toBe(4000)
    expect(income['2027-02']).toBe(4000)
    expect(income['2027-03']).toBe(5000)
    // The average month the forecast shows: ≈ 4,35 Mondays.
    expect(f.income.regular).toEqual([
      { id: 'w', title: 'Підробіток', amount: 4348.21, currency: 'UAH' }
    ])
  })

  it('a daily weekday income: the days left this month count, the passed unmarked ones are «не враховано»', () => {
    const f = forecastPlans(
      ctx({
        now: new Date(2026, 11, 16, 0).getTime(),
        settings: { incomeMode: 'own', incomeOwn: 0 },
        regularIncomes: [weekly({ id: 'd', period: 'day', weekdaysOnly: true, amount: 100 })],
        current: {
          receivedRegular: [
            { id: 'd', key: '2026-12-01' },
            { id: 'd', key: '2026-12-02' }
          ],
          paidRegular: [],
          livingSpent: []
        }
      })
    )
    // 16–31 December: 12 weekdays ahead; 1–15: 11 weekdays, 2 of them received, 9 missed.
    expect(f.months[0].income).toBe(1200)
    expect(f.missedIncome).toEqual([{ id: 'd', title: 'Підробіток', amount: 900, currency: 'UAH' }])
    // January 2027: 21 weekdays.
    expect(f.months[1].income).toBe(2100)
  })
})
