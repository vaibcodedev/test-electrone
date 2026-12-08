/**
 * Фінплани stage 4 — fact against plan, and the five flaws of stage 3: contributions pay the current month's share and
 * are never asked again nor offered to other plans; «Уже відкладено» is a statement as of `savedAt` with its own
 * currency; a payoff plan's pot shrinks by the repayments of its debts (whichever page recorded them); extra already sent
 * this month is not asked again; an installment without terms stops the count. Every error must be on the safe side.
 */
import { describe, expect, it } from 'vitest'
import { forecastPlans, planOptions } from '@shared/domain/plan-engine'
import { paymentsLeftAt, requiredPayment } from '@shared/domain/debt-estimates'
import {
  DEFAULT_PLAN_SETTINGS,
  type Plan,
  type PlanContext,
  type PlanContribution,
  type PlanDebt,
  type PlanRepayment,
  type PlanSettings
} from '@shared/domain/plans'

/** «Today»: 1 December 2026, noon — the whole current month is still ahead. */
const NOW = new Date(2026, 11, 1, 12).getTime()
const day = (y: number, m: number, d: number): number => new Date(y, m - 1, d, 12).getTime()
/** When «Уже відкладено» was stated in these tests: before every fact recorded «later». */
const STATED = day(2026, 11, 25)

/** Overrides of a context: any field, with `settings` given partially. */
type CtxOver = Omit<Partial<PlanContext>, 'settings'> & { settings?: Partial<PlanSettings> }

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
    regularPayments: [],
    // Free money: 60 000 − 22 000 − 5 000 (a long loan's minimum) − 15 000 = 18 000 a month.
    livingLimits: [{ id: 'l1', category: 'groceries', currency: 'UAH', amount: 37000 }],
    livingHistory: [],
    otherHistory: [],
    debts: [debt({ id: 'loan', balance: 1_000_000, minPayment: 5000, required: 5000 })],
    owed: [],
    balances: [],
    current: { receivedRegular: [], paidRegular: [], livingSpent: [] },
    plans: [],
    contributions: [],
    repayments: [],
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
    deadline: '2027-02',
    startMonth: '2026-12',
    saved: 0,
    savedCurrency: null,
    savedAt: STATED,
    cushionMonths: null,
    debtIds: null,
    debtOrder: 'deadline',
    note: '',
    position: seq,
    createdAt: STATED,
    updatedAt: STATED,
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
    startAt: day(2026, 11, 1),
    dueAt: null,
    required: null,
    paidThisMonth: 0,
    ...d
  }
}

function contribution(c: Partial<PlanContribution> & { planId: string }): PlanContribution {
  seq++
  return {
    id: `c${seq}`,
    amount: 1000,
    currency: 'UAH',
    at: NOW,
    note: '',
    createdAt: NOW,
    updatedAt: NOW,
    ...c
  }
}

function repayment(r: Partial<PlanRepayment> & { debtId: string }): PlanRepayment {
  seq++
  return {
    id: `r${seq}`,
    debtTitle: 'Борг',
    currency: 'UAH',
    at: NOW,
    amount: 1000,
    charge: null,
    spent: null,
    spentCurrency: null,
    forMonth: '2026-12',
    createdAt: NOW,
    trashed: false,
    ...r
  }
}

type ForecastPlan = ReturnType<typeof forecastPlans>['months'][number]['plans'][number]
const own = (f: ReturnType<typeof forecastPlans>, id: string, k = 0): ForecastPlan | undefined =>
  f.months[k].plans.find((x) => x.id === id)

describe('«Відкласти»: the current month is planned from its start', () => {
  const car = (): Plan => plan({ id: 'car', amount: 45000 })

  it('without contributions: 15 000 a month, all three months', () => {
    const f = forecastPlans(ctx({ plans: [car()] }))
    const r = f.plans[0]
    expect(r.status).toBe('fits')
    expect(r.monthly).toBe(15000)
    expect(r.month).toEqual({ month: '2026-12', plan: 15000, done: 0, rest: 15000, behind: 0 })
  })

  it('put aside 15 000 this month: the month asks for nothing more, the next months stay at 15 000', () => {
    const f = forecastPlans(
      ctx({ plans: [car()], contributions: [contribution({ planId: 'car', amount: 15000 })] })
    )
    const r = f.plans[0]
    expect(r.saved).toBe(15000)
    expect(r.month).toEqual({ month: '2026-12', plan: 15000, done: 15000, rest: 0, behind: 0 })
    expect(own(f, 'car')).toMatchObject({ native: 0, done: 15000 })
    // The share is not shrunk by what was put aside (that would ask for it again): 30 000 left over January–February.
    expect(own(f, 'car', 1)!.native).toBe(15000)
    expect(r.byDeadline).toBe(45000)
  })

  it('money put aside this month is never offered to a lower plan', () => {
    const lower = plan({ id: 'trip', amount: 100000, deadline: '2027-12' })
    const without = forecastPlans(ctx({ plans: [car(), lower] }))
    const withC = forecastPlans(
      ctx({
        plans: [car(), lower],
        contributions: [contribution({ planId: 'car', amount: 10000 })]
      })
    )
    // Without: 18 000 − 15 000 → 3 000 for the trip. With 10 000 put aside for the car (from money already in hand):
    // the car takes only 5 000 of the month's money, the trip 13 000 — never the 10 000 themselves.
    expect(own(without, 'trip')!.available).toBe(3000)
    expect(own(withC, 'car')).toMatchObject({ native: 5000, done: 10000 })
    expect(own(withC, 'trip')!.available).toBe(13000)
    expect(withC.months[0].free).toBe(18000)
  })

  it('a contribution of last month counts as saved, not as this month: the share is recounted', () => {
    const f = forecastPlans(
      ctx({
        plans: [car()],
        contributions: [contribution({ planId: 'car', amount: 15000, at: day(2026, 11, 28) })]
      })
    )
    const r = f.plans[0]
    expect(r.saved).toBe(15000)
    expect(r.month).toMatchObject({ plan: 10000, done: 0 })
  })

  it('edited and deleted: the answer follows the facts, nothing is kept', () => {
    const c = contribution({ planId: 'car', amount: 15000 })
    const base = { plans: [car()] }
    expect(forecastPlans(ctx({ ...base, contributions: [c] })).plans[0].month!.done).toBe(15000)
    expect(
      forecastPlans(ctx({ ...base, contributions: [{ ...c, amount: 5000 }] })).plans[0].month
    ).toMatchObject({ plan: 15000, done: 5000, rest: 10000 })
    expect(forecastPlans(ctx({ ...base, contributions: [] })).plans[0].month!.done).toBe(0)
  })

  it('behind: the rest of the month gives too little — the gap, then the new monthly', () => {
    // 21 December, nothing put aside: 11/31 of the income is still ahead (≈ 21 290), 7 000 of the limit is left to
    // spend and the loan's 5 000 to pay — ≈ 9 290 for the plan, not 15 000.
    const late = new Date(2026, 11, 21, 12).getTime()
    const f = forecastPlans(
      ctx({
        now: late,
        plans: [car()],
        current: {
          receivedRegular: [],
          paidRegular: [],
          livingSpent: [{ category: 'groceries', currency: 'UAH', amount: 30000 }]
        }
      })
    )
    const r = f.plans[0]
    expect(r.month!.plan).toBe(15000)
    expect(r.month!.done).toBe(0)
    expect(r.month!.rest).toBeCloseTo(9290, -1)
    expect(r.month!.behind).toBeCloseTo(5710, -1)
    // January and February now need more than 15 000 each: the plan is recounted, the past one is never restored.
    expect(r.nextMonthly!).toBeGreaterThan(15000)
    expect(r.status).toBe('fits')
  })

  it('a statement of «Уже відкладено» holds every contribution recorded before it', () => {
    const f = forecastPlans(
      ctx({
        plans: [car()].map((p) => ({ ...p, saved: 10000, savedAt: NOW })),
        contributions: [contribution({ planId: 'car', amount: 10000, createdAt: NOW - 1 })]
      })
    )
    expect(f.plans[0].saved).toBe(10000)
    expect(f.plans[0].savedField).toBe(10000)
  })

  it('a plan reached by what is put aside is done', () => {
    const f = forecastPlans(
      ctx({ plans: [car()], contributions: [contribution({ planId: 'car', amount: 45000 })] })
    )
    expect(f.plans[0].status).toBe('done')
    expect(f.plans[0].month).toBeNull()
  })
})

describe('currencies of what is put aside (flaw 2)', () => {
  const rates = [{ currency: 'USD' as const, sell: 40, buy: 41 }]

  it('«Уже відкладено» keeps its currency when the plan switches to another one', () => {
    const p = plan({ id: 'p', amount: 200000, saved: 1000, savedCurrency: 'USD' })
    // 1 000 $ sold at 40 — never «1 000 ₴».
    const f = forecastPlans(ctx({ settings: { rates }, plans: [p] }))
    expect(f.plans[0].saved).toBe(40000)
    expect(f.plans[0].savedField).toBe(1000)
    expect(f.plans[0].savedCurrency).toBe('USD')
  })

  it('without the rate nothing is counted (never 1:1)', () => {
    const p = plan({ id: 'p', amount: 200000, saved: 1000, savedCurrency: 'USD' })
    const f = forecastPlans(ctx({ plans: [p] }))
    expect(f.missingRates).toEqual(['USD'])
    expect(f.plans[0].status).toBe('needs-rate')
  })

  it('a payoff plan with dollars put aside: sold for the base, then bought for the debts', () => {
    const p = plan({
      id: 'pay',
      kind: 'payoff',
      saved: 100,
      savedCurrency: 'USD',
      debtIds: ['card'],
      deadline: '2027-06'
    })
    const f = forecastPlans(
      ctx({
        settings: { rates },
        debts: [debt({ id: 'card', balance: 10000 })],
        plans: [p]
      })
    )
    expect(f.plans[0].saved).toBe(4000)
    expect(f.plans[0].savedUsed).toBe(4000)
  })

  it('a contribution in dollars to a hryvnia plan: sold at the selling rate', () => {
    const p = plan({ id: 'p', amount: 45000 })
    const f = forecastPlans(
      ctx({
        settings: { rates },
        plans: [p],
        contributions: [contribution({ planId: 'p', amount: 100, currency: 'USD' })]
      })
    )
    expect(f.plans[0].saved).toBe(4000)
    expect(f.plans[0].month!.done).toBe(4000)
  })

  it('a hryvnia contribution to a dollar plan: bought at the buying rate', () => {
    const p = plan({ id: 'p', amount: 1000, currency: 'USD' })
    const f = forecastPlans(
      ctx({
        settings: { rates },
        plans: [p],
        contributions: [contribution({ planId: 'p', amount: 4100 })]
      })
    )
    expect(f.plans[0].saved).toBe(100)
  })
})

describe('payoff: «Уже відкладено» less the repayments after it (flaw 1)', () => {
  const pay = (over: Partial<Plan> = {}): Plan =>
    plan({
      id: 'pay',
      kind: 'payoff',
      saved: 30000,
      debtIds: ['card'],
      deadline: '2027-06',
      ...over
    })

  it('paid 30 000 of it into the debt: nothing is left to pay with — no closing «at once»', () => {
    // The debt was 50 000; after the payment it is 20 000.
    const c = ctx({
      debts: [debt({ id: 'card', balance: 20000 })],
      plans: [pay()],
      repayments: [
        repayment({
          debtId: 'card',
          amount: 30000,
          at: day(2026, 11, 28),
          createdAt: day(2026, 11, 28)
        })
      ]
    })
    const r = forecastPlans(c).plans[0]
    expect(r.saved).toBe(0)
    expect(r.savedSpent).toBe(30000)
    expect(r.savedUsed).toBe(0)
    expect(r.savedField).toBe(0)
    // Before the fix the 30 000 went into the remaining 20 000 a second time: «Досить уже відкладеного».
    expect(r.debts[0].closesAt).not.toBe('2026-12')
  })

  it('the payment deleted in the debt history: the pot is whole again', () => {
    const r = forecastPlans(
      ctx({ debts: [debt({ id: 'card', balance: 50000 })], plans: [pay()], repayments: [] })
    ).plans[0]
    expect(r.saved).toBe(30000)
    expect(r.savedUsed).toBe(30000)
  })

  it('a payment made in Борги counts the same; one recorded before the statement does not', () => {
    const before = repayment({
      debtId: 'card',
      amount: 5000,
      at: day(2026, 11, 20),
      createdAt: STATED - 1
    })
    const after = repayment({
      debtId: 'card',
      amount: 2000,
      at: day(2026, 11, 26),
      createdAt: STATED + 1
    })
    const r = forecastPlans(
      ctx({
        debts: [debt({ id: 'card', balance: 43000 })],
        plans: [pay()],
        repayments: [before, after]
      })
    ).plans[0]
    expect(r.savedSpent).toBe(2000)
    expect(r.saved).toBe(28000)
  })

  it('a repayment of a debt now in the trash still took the money; another debt’s does not', () => {
    const r = forecastPlans(
      ctx({
        debts: [debt({ id: 'card', balance: 50000 })],
        plans: [pay({ debtIds: ['card', 'gone'] })],
        repayments: [
          repayment({ debtId: 'gone', amount: 10000, trashed: true }),
          repayment({ debtId: 'other', amount: 7000 })
        ]
      })
    ).plans[0]
    expect(r.savedSpent).toBe(10000)
    expect(r.saved).toBe(20000)
  })

  it('a dollar debt paid without saying the cost: valued at the buying rate (more is taken, never less)', () => {
    const r = forecastPlans(
      ctx({
        settings: { rates: [{ currency: 'USD', sell: 40, buy: 41 }] },
        debts: [debt({ id: 'card', balance: 50000 })],
        plans: [pay({ debtIds: ['card', 'usd'] })],
        repayments: [repayment({ debtId: 'usd', currency: 'USD', amount: 100 })]
      })
    ).plans[0]
    expect(r.savedSpent).toBe(4100)
  })

  it('the buying rate is asked for when a repayment needs it', () => {
    const f = forecastPlans(
      ctx({
        settings: { rates: [{ currency: 'USD', sell: 40, buy: null }] },
        debts: [debt({ id: 'card', balance: 50000 })],
        plans: [pay({ debtIds: ['card', 'usd'] })],
        repayments: [repayment({ debtId: 'usd', currency: 'USD', amount: 100 })]
      })
    )
    expect(f.missingRates).toEqual(['USD'])
  })
})

describe('payoff: extra already sent this month is not asked again', () => {
  // A 10 000 loan with a 1 000 minimum, to close by March: 1 000 + 1 500 a month.
  const card = (over: Partial<PlanDebt> = {}): PlanDebt =>
    debt({ id: 'card', balance: 10000, minPayment: 1000, required: 1000, ...over })
  const pay = (over: Partial<Plan> = {}): Plan =>
    plan({ id: 'pay', kind: 'payoff', debtIds: ['card'], deadline: '2027-03', ...over })

  it('nothing paid yet: 1 500 on top of the minimum every month', () => {
    const f = forecastPlans(ctx({ debts: [ctx().debts[0], card()], plans: [pay()] }))
    const r = f.plans[0]
    expect(r.status).toBe('fits')
    expect(r.monthly).toBeGreaterThanOrEqual(1500)
    expect(r.monthly).toBeLessThan(1510)
    expect(own(f, 'pay')!.base).toBe(r.monthly)
  })

  it('paid 2 500 this month (the minimum and the extra): the month asks for nothing more', () => {
    const f = forecastPlans(
      ctx({
        debts: [ctx().debts[0], card({ balance: 7500, paidThisMonth: 2500 })],
        plans: [pay()]
      })
    )
    const r = f.plans[0]
    // At most the rounding of the estimate («≈», whole units within 0,2 %).
    expect(own(f, 'pay')!.done).toBe(1500)
    expect(own(f, 'pay')!.base).toBeLessThan(10)
    // The constant extra stays (≈ 1 500): it is not shrunk by what was sent, so it isn't asked a second time.
    expect(r.monthly).toBeGreaterThanOrEqual(1500)
    expect(r.monthly).toBeLessThan(1510)
    expect(r.month).toMatchObject({ done: 2500, behind: 0 })
    expect(r.status).toBe('fits')
  })

  it('paid from the pot this month: the pot paid it, the month’s money still sends the extra', () => {
    const f = forecastPlans(
      ctx({
        debts: [ctx().debts[0], card({ balance: 7500, paidThisMonth: 2500 })],
        plans: [pay({ saved: 2500 })],
        repayments: [repayment({ debtId: 'card', amount: 2500, createdAt: STATED + 1 })]
      })
    )
    const r = f.plans[0]
    expect(r.saved).toBe(0)
    expect(own(f, 'pay')!.done).toBe(0)
    expect(own(f, 'pay')!.base).toBeGreaterThan(0)
    expect(r.status).toBe('fits')
  })
})

describe('a debt with a due date: this month’s part is counted from the month’s start', () => {
  it('a part already paid this month is not asked again', () => {
    // 4 000 to give back by March, nothing monthly: 1 000 a month. Paid 1 000 in December already.
    const friend = debt({
      id: 'f',
      kind: 'plain',
      balance: 3000,
      payDay: null,
      dueAt: day(2027, 3, 15),
      paidThisMonth: 1000
    })
    const f = forecastPlans(ctx({ debts: [ctx().debts[0], friend] }))
    expect(f.months[0].debtPayments.find((x) => x.id === 'f')!.required).toBe(0)
    const fresh = debt({
      id: 'f',
      kind: 'plain',
      balance: 4000,
      payDay: null,
      dueAt: day(2027, 3, 15)
    })
    expect(
      forecastPlans(ctx({ debts: [ctx().debts[0], fresh] })).months[0].debtPayments.find(
        (x) => x.id === 'f'
      )!.required
    ).toBe(1000)
  })
})

describe('review: an installment entered after paying early (startPaid)', () => {
  it('the start month’s later payment day is no payment left: 3 left, 1 000 each, one more commission', () => {
    const t = {
      kind: 'installment' as const,
      balance: 3000,
      rate: null,
      ratePeriod: 'year' as const,
      minPayment: null,
      minPercent: null,
      payDay: 20,
      graceUntil: null,
      paymentsLeft: 3,
      monthlyFee: null,
      feeStopsEarly: false,
      startAt: day(2026, 11, 10)
    }
    const at = day(2026, 11, 25)
    expect(paymentsLeftAt(t, at)).toBe(2)
    expect(paymentsLeftAt({ ...t, startPaid: true }, at)).toBe(3)
    expect(requiredPayment({ ...t, startPaid: true }, at)).toBe(1000)
  })
})

describe('review: what is put aside is unknown without its rate (never the raw figure)', () => {
  const pay = plan({
    id: 'pay',
    kind: 'payoff',
    saved: 30000,
    debtIds: ['card'],
    deadline: '2027-06'
  })
  const paidAll = [repayment({ debtId: 'card', amount: 30000, createdAt: STATED + 1 })]

  it('the plan needs a rate elsewhere: the pot is still counted — 30 000 paid, nothing left', () => {
    const r = forecastPlans(
      ctx({
        debts: [
          debt({ id: 'card', balance: 20000 }),
          debt({ id: 'usd', currency: 'USD', balance: 100 })
        ],
        plans: [pay],
        repayments: paidAll
      })
    ).plans[0]
    expect(r.status).toBe('needs-rate')
    expect(r.savedField).toBe(0)
    expect(r.savedSpent).toBe(30000)
  })

  it('the pot itself needs the missing rate: unknown (null), not 30 000', () => {
    const r = forecastPlans(
      ctx({
        debts: [debt({ id: 'card', balance: 20000 })],
        plans: [{ ...pay, debtIds: ['card', 'usd'] }],
        repayments: [
          repayment({ debtId: 'usd', currency: 'USD', amount: 100, createdAt: STATED + 1 })
        ]
      })
    ).plans[0]
    expect(r.status).toBe('needs-rate')
    expect(r.savedField).toBeNull()
  })

  it('an installment without terms blocks the plans, but the pot is known', () => {
    const r = forecastPlans(
      ctx({
        debts: [
          debt({ id: 'card', balance: 20000 }),
          debt({ id: 'i', kind: 'installment', balance: 900 })
        ],
        plans: [pay],
        repayments: paidAll
      })
    ).plans[0]
    expect(r.status).toBe('needs-terms')
    expect(r.savedField).toBe(0)
  })
})

describe('review: «Гроші на витрати до кінця місяця» less what is put aside after them', () => {
  const settings = {
    inHand: [{ currency: 'UAH' as const, amount: 20000 }],
    inHandMonth: '2026-12',
    inHandAt: NOW - 1000
  }

  it('a contribution recorded after them comes off; one recorded before does not', () => {
    const after = forecastPlans(
      ctx({
        settings,
        plans: [plan({ id: 'p', amount: 45000 })],
        contributions: [contribution({ planId: 'p', amount: 5000 })]
      })
    )
    expect(after.inHand).toEqual([{ currency: 'UAH', amount: 20000 }])
    expect(after.inHandLeft).toEqual([{ currency: 'UAH', amount: 15000 }])
    const before = forecastPlans(
      ctx({
        settings,
        plans: [plan({ id: 'p', amount: 45000 })],
        contributions: [contribution({ planId: 'p', amount: 5000, createdAt: NOW - 2000 })]
      })
    )
    expect(before.inHandLeft).toEqual([{ currency: 'UAH', amount: 20000 }])
  })

  it('a short month is covered only by what is left of them', () => {
    // 60 000 in, 37 000 + 5 000 + 30 000 out: 12 000 short, 20 000 in hand, 15 000 put aside since → 5 000 left.
    const f = forecastPlans(
      ctx({
        settings,
        regularPayments: [
          {
            id: 'rent',
            title: 'Оренда',
            amount: 30000,
            currency: 'UAH',
            period: 'monthly',
            essential: true,
            startedAt: null,
            billingDay: 1,
            billingMonth: 0
          }
        ],
        plans: [plan({ id: 'p', amount: 45000 })],
        contributions: [contribution({ planId: 'p', amount: 15000 })]
      })
    )
    expect(f.months[0].inHand).toBe(5000)
    expect(f.months[0].owed).toBe(7000)
  })
})

describe('an installment without its payment and its number of payments (flaw 5)', () => {
  it('nothing is counted until one is set — neither «nothing» nor «all at once»', () => {
    const inst = debt({ id: 'i', kind: 'installment', title: 'Ноутбук', balance: 24000, payDay: 5 })
    const c = ctx({ debts: [inst], plans: [plan({ id: 'p', amount: 45000 })] })
    const f = forecastPlans(c)
    expect(f.missingTerms).toEqual([{ id: 'i', title: 'Ноутбук' }])
    expect(f.plans[0].status).toBe('needs-terms')
    expect(f.months).toEqual([])
    expect(planOptions(c, 'p')).toBeNull()
  })

  it('with the number of payments it is counted as usual', () => {
    const inst = debt({
      id: 'i',
      kind: 'installment',
      balance: 24000,
      payDay: 5,
      paymentsLeft: 12,
      required: 2000
    })
    const f = forecastPlans(ctx({ debts: [inst], plans: [plan({ id: 'p', amount: 45000 })] }))
    expect(f.missingTerms).toEqual([])
    expect(f.plans[0].status).not.toBe('needs-terms')
  })
})
