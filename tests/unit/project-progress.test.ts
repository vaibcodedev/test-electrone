/** The middle of a project row: the bar only when there is something to measure, the deadline in its tone. */
import { describe, expect, it } from 'vitest'
import type { ProjectSummary } from '@shared/domain/crm'
import { projectProgress } from '@/domains/crm/model/project-progress'

const NBSP = new RegExp(`[${String.fromCharCode(0xa0, 0x202f)}]`, 'g')
const sp = (s: unknown): string => String(s).replace(NBSP, ' ')
const DAY = 86_400_000
const TODAY = new Date(2026, 4, 10, 12).getTime()

const project = (patch: Partial<ProjectSummary>): ProjectSummary =>
  ({
    billing: 'fixed',
    status: 'active',
    currency: 'USD',
    fixedPrice: 1000,
    paidAmount: 500,
    paid: { USD: 500 },
    budgetHours: 0,
    trackedMinutes: 0,
    retainerMonths: 0,
    earnedAmount: 0,
    dueAt: null,
    ...patch
  }) as ProjectSummary

describe('a fixed price', () => {
  it('half paid: a bar and «50%»', () => {
    const p = projectProgress(project({}), TODAY)
    expect(p.bar).toMatchObject({ value: 500, max: 1000 })
    expect(sp(p.amount)).toBe('50%')
    expect(p.due).toBeNull()
  })

  it('no price: no bar, the words say so', () => {
    const p = projectProgress(project({ fixedPrice: 0 }), TODAY)
    expect(p.bar).toBeNull()
    expect(p.amount).toBe('вартість не вказана')
  })

  it('paid over the price caps at 100%', () => {
    const p = projectProgress(project({ paidAmount: 1500 }), TODAY)
    expect(sp(p.amount)).toBe('100%')
  })
})

describe('hourly', () => {
  it('not tracked yet: no bar', () => {
    const p = projectProgress(project({ billing: 'hourly' }), TODAY)
    expect(p.bar).toBeNull()
    expect(p.amount).toBe('ще не відстежено')
  })

  it('tracked without a budget: hours only, no bar', () => {
    const p = projectProgress(project({ billing: 'hourly', trackedMinutes: 90 }), TODAY)
    expect(p.bar).toBeNull()
    expect(p.amount).toMatch(/1/)
  })

  it('tracked against a budget: a bar of hours', () => {
    const p = projectProgress(
      project({ billing: 'hourly', trackedMinutes: 30 * 60, budgetHours: 60 }),
      TODAY
    )
    expect(p.bar).toMatchObject({ value: 30, max: 60 })
    expect(sp(p.amount)).toMatch(/^50%/)
  })
})

describe('retainer', () => {
  it('no amount: nothing to measure', () => {
    const p = projectProgress(project({ billing: 'retainer', fixedPrice: 0 }), TODAY)
    expect(p.bar).toBeNull()
    expect(p.amount).toBe('суму не вказано')
  })

  it('not billed yet: «ще не нараховано», no bar', () => {
    const p = projectProgress(project({ billing: 'retainer' }), TODAY)
    expect(p.bar).toBeNull()
    expect(p.amount).toBe('ще не нараховано')
  })

  it('billed months: paid of earned, the months with the right form', () => {
    const one = projectProgress(
      project({ billing: 'retainer', retainerMonths: 1, earnedAmount: 500, paidAmount: 250 }),
      TODAY
    )
    expect(sp(one.amount)).toBe('50% за 1 місяць')
    const five = projectProgress(
      project({ billing: 'retainer', retainerMonths: 5, earnedAmount: 2500, paidAmount: 2500 }),
      TODAY
    )
    expect(sp(five.amount)).toBe('100% за 5 місяців')
  })
})

describe('without billing', () => {
  it('no bar ever; tracked time is the line', () => {
    expect(projectProgress(project({ billing: 'none' as never }), TODAY).bar).toBeNull()
    expect(
      projectProgress(project({ billing: 'none' as never, trackedMinutes: 60 }), TODAY).amount
    ).toMatch(/відстежено/)
  })
})

describe('the deadline', () => {
  it('past, on a live project: «мав бути», warn', () => {
    const p = projectProgress(project({ dueAt: TODAY - 2 * DAY }), TODAY)
    expect(p.due).toMatchObject({ tone: 'warn' })
    expect(p.due?.text).toMatch(/^мав бути /)
  })

  it('today and the next three days are «soon», the fourth is plain', () => {
    expect(projectProgress(project({ dueAt: TODAY }), TODAY).due?.tone).toBe('soon')
    expect(projectProgress(project({ dueAt: TODAY + 3 * DAY }), TODAY).due?.tone).toBe('soon')
    expect(projectProgress(project({ dueAt: TODAY + 4 * DAY }), TODAY).due?.tone).toBeUndefined()
  })

  it('a finished project past its date is not shamed', () => {
    const p = projectProgress(project({ status: 'done', dueAt: TODAY - 9 * DAY }), TODAY)
    expect(p.due?.tone).toBeUndefined()
    expect(p.due?.text).toMatch(/^до /)
  })

  it('a potential project is live: its past deadline is warned too', () => {
    expect(projectProgress(project({ status: 'lead', dueAt: TODAY - DAY }), TODAY).due?.tone).toBe(
      'warn'
    )
  })

  it('the whole line carries the deadline', () => {
    const p = projectProgress(project({ dueAt: TODAY + 10 * DAY }), TODAY)
    expect(p.full.endsWith(p.due!.text)).toBe(true)
  })
})
