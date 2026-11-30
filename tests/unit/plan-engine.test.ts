/**
 * Фінплани engine: worked examples checked by hand, several plans by priority, currencies with two rates, debts that end
 * or come due inside a plan, and the edges (no free money, past deadlines, nothing to pay, huge sums).
 */
import { describe, expect, it } from 'vitest'
import {
  forecastIncome,
  forecastPlans,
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
const day = (y: number, m: number, d: number): number => new Date(y, m - 1, d, 12).getTime()

function ctx(over: Partial<PlanContext> & { settings?: Partial<PlanSettings> } = {}): PlanContext {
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
function example(
  over: Partial<PlanContext> & { settings?: Partial<PlanSettings> } = {}
): PlanContext {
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
        startedAt: null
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
    expect(r.earnMore).toBe(7000)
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
    expect(r.earnMore).toBeNull()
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
    expect(tight.breakdown?.free).toBe(17000)
    expect(tight.status).toBe('short')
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
        startedAt: null
      },
      {
        id: 'dom',
        title: 'Домен',
        amount: 1200,
        currency: 'UAH',
        period: 'yearly',
        essential: false,
        startedAt: null
      }
    )
    const r = forecastPlans(c).plans[0]
    expect(r.breakdown?.regular).toBe(15500)
    expect(r.cuts.map((x) => [x.title, x.monthly])).toEqual([
      ['Netflix', 400],
      ['Домен', 100]
    ])
    expect(r.cutsTotal).toBe(500)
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
    expect(f.plans[0].earnMore).toBe(2000)
    expect(f.plans[1].earnMore).toBe(4000)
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
    expect(r.earnMore).toBeGreaterThan(0)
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

    const fromWithdrawal = forecastPlans(
      ctx({
        settings: { incomeMode: 'own', incomeOwn: 1000 },
        debts: [usdLoan()],
        lastRates: [{ currency: 'USD', rate: 40.5, at: NOW }]
      })
    )
    expect(fromWithdrawal.missingRates).toEqual([])
    expect(fromWithdrawal.rates[0]).toMatchObject({
      sell: 40.5,
      buy: 40.5,
      sellFrom: 'withdrawal',
      buyFrom: 'sell'
    })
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
  const hist = (contracts: number[], oneOff: number[] = []) =>
    contracts.map((c, i) => ({
      month: `2026-${String(6 + i).padStart(2, '0')}`,
      contracts: c ? { USD: c } : {},
      oneOff: oneOff[i] ? { UAH: oneOff[i] } : {}
    }))

  it('median of 6 full months per currency, contract income less the average withdrawal fee', () => {
    const i = forecastIncome(
      ctx({
        incomeHistory: hist([1000, 0, 2000, 1500, 500, 3000], [0, 5000]),
        withdrawalFees: [{ currency: 'USD', share: 0.02 }]
      })
    )
    expect(i.used).toBe('median')
    // 980, 0, 1960, 1470, 490, 2940 → (980 + 1470) / 2.
    expect(i.other).toEqual({ USD: 1225 })
    expect(i.fees).toEqual([{ currency: 'USD', share: 0.02 }])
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
    expect(f.plans[0].earnMore).toBeGreaterThan(0)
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
