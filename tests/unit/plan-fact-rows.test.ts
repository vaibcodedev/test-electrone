import { describe, expect, it } from 'vitest'
import type { PlanContribution, PlanRepayment } from '@shared/domain/plans'
import { factMonths, planDebts, planFactRows } from '@/domains/finance/plans/model/fact'
import { blockerOf } from '@/domains/finance/plans/model/verdict'

const DAY = 86_400_000
const T0 = new Date(2026, 5, 15).getTime()

const contribution = (id: string, at: number, createdAt = at): PlanContribution =>
  ({ id, planId: 'p1', at, createdAt, amount: 100, currency: 'UAH', note: '' }) as PlanContribution

const repayment = (id: string, debtId: string, at: number, createdAt = at): PlanRepayment =>
  ({
    id,
    debtId,
    debtTitle: `Борг ${debtId}`,
    at,
    createdAt,
    amount: 50,
    currency: 'UAH',
    charge: 0,
    trashed: false
  }) as PlanRepayment

describe('plan fact rows', () => {
  it('a saving plan lists its own contributions, newest first, marking those inside «Уже відкладено»', () => {
    const rows = planFactRows(
      { id: 'p1', kind: 'save', debtIds: null, createdAt: T0, savedAt: T0 + DAY },
      [
        contribution('a', T0),
        contribution('b', T0 + 2 * DAY),
        { ...contribution('x', T0), planId: 'p2' }
      ],
      []
    )
    expect(rows.map((r) => [r.id, r.inSaved])).toEqual([
      ['b', false],
      ['a', true]
    ])
  })

  it('a payoff plan lists repayments of its debts made since it exists', () => {
    const rows = planFactRows(
      { id: 'p1', kind: 'payoff', debtIds: ['d1'], createdAt: T0, savedAt: null },
      [],
      [
        repayment('old', 'd1', T0 - 3 * DAY),
        repayment('late', 'd1', T0 - 3 * DAY, T0 + DAY),
        repayment('new', 'd1', T0 + DAY),
        repayment('other', 'd2', T0 + DAY)
      ]
    )
    expect(rows.map((r) => r.id)).toEqual(['new', 'late'])
    expect(rows[0].title).toBe('Платіж: Борг d1')
  })

  it('groups rows by month and picks the payoff plan debts', () => {
    const rows = planFactRows(
      { id: 'p1', kind: 'save', debtIds: null, createdAt: T0, savedAt: null },
      [contribution('a', T0), contribution('b', T0 + 30 * DAY)],
      []
    )
    expect([...factMonths(rows).keys()]).toHaveLength(2)
    const debts = [{ id: 'd1' }, { id: 'd2' }]
    expect(planDebts({ kind: 'payoff', debtIds: ['d2'] }, debts)).toEqual([{ id: 'd2' }])
    expect(planDebts({ kind: 'payoff', debtIds: null }, debts)).toEqual(debts)
    expect(planDebts({ kind: 'save', debtIds: null }, debts)).toEqual([])
  })
})

describe('blockerOf', () => {
  const plans = [
    { id: 'a', title: 'Перший' },
    { id: 'b', title: 'Другий' }
  ]
  it('names a late plan above a late one', () => {
    const f = { plans: [{ id: 'a', status: 'short' }] } as Parameters<typeof blockerOf>[2]
    expect(blockerOf({ id: 'b' }, { status: 'past' }, f, plans)).toBe('Перший')
    expect(blockerOf({ id: 'b' }, { status: 'ok' } as never, f, plans)).toBeNull()
    expect(blockerOf({ id: 'a' }, { status: 'short' }, f, plans)).toBeNull()
  })
})
