/**
 * A debt row on «Борги»: the windows «Залишок» / «Платіж» (missed — «Прострочено», paid — in words, closed — what
 * interest cost) and the bar of this month's payment with its caption. Display only: the numbers come from the debt.
 */
import { describe, expect, it } from 'vitest'
import type { Debt } from '@shared/domain/debts'
import { debtFigures, debtProgress, debtTerms } from '@/domains/finance/debts/model/debt-row'

const NBSP = new RegExp(`[${String.fromCharCode(0xa0, 0x202f)}]`, 'g')
const sp = (s: unknown): string => String(s).replace(NBSP, ' ')
const DAY = 86_400_000

const debt = (patch: Partial<Debt>): Debt =>
  ({
    title: 'Кредитка',
    direction: 'owe',
    kind: 'card',
    currency: 'USD',
    rate: 36,
    ratePeriod: 'year',
    balance: 22_400,
    status: 'open',
    closedAt: null,
    charged: 0,
    required: 1120,
    paidThisMonth: 400,
    paidByStart: false,
    nextDueAt: Date.now() + 6 * DAY,
    overdue: null,
    ...patch
  }) as Debt

describe('debtTerms', () => {
  it('the kind and the rate; no rate for a kind without one', () => {
    expect(sp(debtTerms(debt({})))).toBe('Кредитка · 36% на рік')
    expect(debtTerms(debt({ kind: 'plain', rate: 5 }))).toBe('Без відсотків')
  })
})

describe('debtFigures', () => {
  it('the balance and what is left of the month’s payment, short', () => {
    const [balance, pay] = debtFigures(debt({}))
    expect(balance.label).toBe('Залишок')
    expect(sp(balance.value)).toBe('22 400 USD')
    expect(pay).toMatchObject({ label: 'Платіж', tone: undefined })
    expect(sp(pay.value)).toBe('720 USD')
    expect(sp(pay.title)).toContain('≈ 720,00 USD')
  })

  it('a missed payment day says «Прострочено» in warn', () => {
    const [, pay] = debtFigures(debt({ overdue: { at: Date.now() - DAY, what: 'payment' } }))
    expect(pay).toMatchObject({ label: 'Прострочено', tone: 'warn' })
  })

  it('paid this month, no monthly payment — in words', () => {
    expect(debtFigures(debt({ paidThisMonth: 1120 }))[1]).toMatchObject({ value: 'сплачено' })
    expect(debtFigures(debt({ required: null }))[1]).toMatchObject({ value: 'немає' })
  })

  it('closed: no balance, what interest and fees cost; overpaid — in warn', () => {
    const closed = debtFigures(debt({ status: 'closed', balance: 0, charged: 1240 }))
    expect(closed[0]).toMatchObject({ label: 'Залишок', value: 'немає', tone: 'muted' })
    expect(closed[1].label).toBe('Відсотки й комісії')
    const over = debtFigures(debt({ status: 'overpaid', balance: -500 }))
    expect(over[0]).toMatchObject({ label: 'Переплата', tone: 'warn' })
    expect(sp(over[0].value)).toBe('500 USD')
  })
})

describe('debtProgress', () => {
  it('paid of the month’s payment and the payment day', () => {
    const p = debtProgress(debt({}))
    expect(p.bar).toMatchObject({ value: 400, max: 1120 })
    expect(sp(p.amount)).toBe('36%')
    expect(p.term.text).toMatch(/^до /)
    expect(p.term.warn).toBe(false)
  })

  it('a missed term is the caption, in warn', () => {
    const p = debtProgress(debt({ overdue: { at: Date.now() - 3 * DAY, what: 'payment' } }))
    expect(p.term.text).toMatch(/не внесено$/)
    expect(p.term.warn).toBe(true)
  })

  it('no monthly payment — no bar, the term alone', () => {
    const p = debtProgress(debt({ required: null, kind: 'plain', nextDueAt: null }))
    expect(p.bar).toBeNull()
    expect(p.amount).toBeNull()
    expect(p.term.text).toBe('без графіка платежів')
  })
})
