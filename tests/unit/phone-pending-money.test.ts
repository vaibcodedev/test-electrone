/**
 * Money added on the phone in the section totals before Vault has it (src/mobile/model/pending-money.ts): an expense or
 * income waiting for Vault is in the month's tiles with a note, and leaves them once the snapshot has its record; a
 * repayment lowers the debt and the debts' totals; money put aside joins the plan; refused entries never count;
 * currencies are never mixed.
 */
import { describe, expect, it } from 'vitest'
import type {
  OutboxApplied,
  OutboxEntry,
  PhoneOp,
  PhoneSnapshot,
  SectionData
} from '@shared/domain/phone'
import { withPendingMoney } from '../../src/mobile/model/pending-money'
import type { OutboxSnapshotView } from '../../src/mobile/model/pending'
import { sectionView } from '../../src/mobile/model/sections'
import { SAMPLE_MONEY_SNAPSHOT } from '../../src/mobile/model/story-samples-money'
import { SAMPLE_SNAPSHOT } from '../../src/mobile/model/story-samples'
import type { Figure } from '../../src/mobile/model/types'

const DEC = (d: number): number => new Date(2026, 11, d, 12).getTime()

let n = 0
const waiting = (op: PhoneOp, state: OutboxEntry['state'] = 'queued'): OutboxEntry => ({
  id: `e${++n}`,
  op,
  createdAt: DEC(10),
  state,
  message: state === 'rejected' ? 'Ні' : null
})

const applied = (op: PhoneOp, ref: OutboxApplied['ref'], at?: number): OutboxApplied => ({
  entry: waiting(op, 'sent'),
  message: null,
  ref,
  at
})

const view = (entries: OutboxEntry[], recent: OutboxApplied[] = []): OutboxSnapshotView => ({
  entries,
  recent
})

const expense = (amount: number, currency = 'UAH'): PhoneOp => ({
  type: 'expense.create',
  title: 'Кава',
  amount,
  currency: currency as 'UAH',
  category: 'groceries',
  at: DEC(10),
  note: ''
})

const income = (amount: number): PhoneOp => ({
  type: 'income.create',
  title: 'Повернення податку',
  amount,
  currency: 'UAH',
  kind: 'other',
  at: DEC(10),
  note: ''
})

/** The section's tiles as the phone shows them. */
const tiles = (snapshot: PhoneSnapshot, id: 'income' | 'expenses' | 'debts'): Figure[] =>
  (sectionView(id, snapshot.sections)?.summary ?? []).map((f) => ({ ...f, value: plain(f.value) }))

/** Sums are formatted with narrow spaces: compared with plain ones. */
const plain = (s: string): string => s.replace(/[\u00a0\u202f]/g, ' ')

const tile = (all: Figure[], label: string): Figure | undefined =>
  all.find((f) => f.label.startsWith(label))

describe('money from the phone in the totals', () => {
  it('counts a waiting expense in «Витрати» and «Прибуток», with a note', () => {
    const shown = withPendingMoney(SAMPLE_MONEY_SNAPSHOT, view([waiting(expense(120))]))
    const all = tiles(shown, 'expenses')
    expect(tile(all, 'Витрати')).toMatchObject({
      value: expect.stringContaining('570'),
      hint: 'Разом із 1 записом з телефона'
    })
    expect(tile(all, 'Прибуток')?.value).toContain('30 630')
    expect(tile(all, 'Дохід')?.hint).toBeUndefined()
    const month = shown.sections.expenses?.months[0]
    expect(month?.expensesByCategory).toContainEqual({
      category: 'groceries',
      amount: 120,
      currency: 'UAH'
    })
    // Income has the same months: its tiles count it too.
    expect(tile(tiles(shown, 'income'), 'Витрати')?.value).toContain('570')
  })

  it('drops the note once the snapshot has the record Vault made', () => {
    const op = expense(120)
    const made: SectionData<'expenses'>['items'][number] = {
      id: 'x1',
      title: 'Кава',
      amount: 120,
      currency: 'UAH',
      category: 'groceries',
      at: DEC(10),
      note: '',
      regular: false,
      debt: false
    }
    const month = SAMPLE_MONEY_SNAPSHOT.sections.expenses!.months[0]
    const newer: PhoneSnapshot = {
      ...SAMPLE_MONEY_SNAPSHOT,
      sections: {
        ...SAMPLE_MONEY_SNAPSHOT.sections,
        expenses: {
          ...SAMPLE_MONEY_SNAPSHOT.sections.expenses!,
          items: [made],
          months: [{ ...month, expenses: { UAH: 570, USD: 12 } }]
        }
      }
    }
    const shown = withPendingMoney(newer, view([], [applied(op, { type: 'expense', id: 'x1' })]))
    expect(shown).toBe(newer)
    const all = tiles(shown, 'expenses')
    expect(tile(all, 'Витрати')?.hint).toBeUndefined()
    expect(tile(all, 'Витрати')?.value).toContain('570')
  })

  it('counts what Vault applied after the snapshot, and not what it applied before', () => {
    const createdAt = SAMPLE_MONEY_SNAPSHOT.createdAt
    const after = withPendingMoney(
      SAMPLE_MONEY_SNAPSHOT,
      view([], [applied(income(500), { type: 'income', id: 'new' }, createdAt + 1)])
    )
    expect(tile(tiles(after, 'income'), 'Дохід')?.value).toContain('31 700')
    const before = withPendingMoney(
      SAMPLE_MONEY_SNAPSHOT,
      view([], [applied(income(500), { type: 'income', id: 'new' }, createdAt - 1)])
    )
    expect(before).toBe(SAMPLE_MONEY_SNAPSHOT)
  })

  it('marks, but does not count, an applied entry whose answer says nothing', () => {
    const shown = withPendingMoney(SAMPLE_MONEY_SNAPSHOT, view([], [applied(income(500), null)]))
    const first = tile(tiles(shown, 'income'), 'Дохід')
    expect(first?.value).toContain('31 200')
    expect(first?.hint).toBe('Зміни з телефона врахуються після Vault')
  })

  it('counts waiting income in «Дохід» and never a refused one', () => {
    const shown = withPendingMoney(
      SAMPLE_MONEY_SNAPSHOT,
      view([waiting(income(800)), waiting(income(5000), 'rejected')])
    )
    const all = tiles(shown, 'income')
    expect(tile(all, 'Дохід')).toMatchObject({
      value: expect.stringContaining('32 000'),
      hint: 'Разом із 1 записом з телефона'
    })
    expect(withPendingMoney(SAMPLE_MONEY_SNAPSHOT, view([waiting(income(5000), 'rejected')]))).toBe(
      SAMPLE_MONEY_SNAPSHOT
    )
  })

  it('keeps each currency apart', () => {
    const shown = withPendingMoney(
      SAMPLE_MONEY_SNAPSHOT,
      view([waiting(expense(8, 'USD')), waiting(expense(30, 'EUR'))])
    )
    const month = shown.sections.expenses!.months[0]
    expect(month.expenses).toEqual({ UAH: 450, USD: 20, EUR: 30 })
    expect(month.profit).toEqual({ UAH: 30_750, USD: -20, EUR: -30 })
    expect(month.pending).toEqual({ income: 0, expenses: 2, changed: false })
  })

  it('counts «Оплачено» and «Отримано» only when the month still waits for them', () => {
    const shown = withPendingMoney(
      SAMPLE_MONEY_SNAPSHOT,
      view([
        // Already paid on the computer: Vault keeps its mark.
        waiting({
          type: 'subscription.pay',
          id: 's1',
          month: '2026-12',
          amount: 12,
          currency: 'USD'
        }),
        waiting({
          type: 'subscription.pay',
          id: 's2',
          month: '2026-12',
          amount: 450,
          currency: 'UAH'
        }),
        waiting({
          type: 'regular-income.receive',
          id: 'ri3',
          key: '2026-12-10',
          amount: 180,
          currency: 'UAH'
        }),
        waiting({
          type: 'regular-income.receive',
          id: 'ri1',
          key: '2026-12',
          amount: 30_000,
          currency: 'UAH'
        })
      ])
    )
    const month = shown.sections.income!.months[0]
    expect(month.expenses).toEqual({ UAH: 900, USD: 12 })
    expect(month.incomeTotal).toEqual({ UAH: 31_380 })
    expect(month.pending).toEqual({ income: 1, expenses: 1, changed: false })
  })

  it('adds a month the snapshot is too old to have', () => {
    const jan: PhoneOp = { ...expense(200), at: new Date(2027, 0, 2, 9).getTime() } as PhoneOp
    const shown = withPendingMoney(SAMPLE_MONEY_SNAPSHOT, view([waiting(jan)]))
    const months = shown.sections.expenses!.months
    expect(months.map((m) => m.month)).toEqual(['2027-01', '2026-12'])
    expect(months[0]).toMatchObject({ expenses: { UAH: 200 }, profit: { UAH: -200 } })
    expect(tile(tiles(shown, 'expenses'), 'Дохід')?.label).toBe('Дохід · Січень 2027')
  })

  it('only marks the months of a waiting change of a sum', () => {
    const shown = withPendingMoney(
      SAMPLE_MONEY_SNAPSHOT,
      view([
        waiting({
          type: 'expense.update',
          id: 'x1',
          amount: 99,
          base: {
            title: 'Кава',
            amount: 120,
            currency: 'UAH',
            category: 'groceries',
            at: DEC(3),
            note: ''
          }
        })
      ])
    )
    const month = shown.sections.expenses!.months[0]
    expect(month.expenses).toEqual({ UAH: 450, USD: 12 })
    expect(month.pending?.changed).toBe(true)
  })
})

describe('debts from the phone', () => {
  const repay = (amount: number, at = DEC(10), overpay = false): PhoneOp => ({
    type: 'debt.repay',
    debtId: 'd1',
    amount,
    at,
    note: '',
    overpay
  })

  it('lowers the balance and what is owed, and this month’s payment', () => {
    // The sample card: 8 830 UAH left, 526,50 due this month, 2 000 paid — the payment is already covered.
    const base: PhoneSnapshot = {
      ...SAMPLE_SNAPSHOT,
      sections: {
        ...SAMPLE_SNAPSHOT.sections,
        debts: {
          ...SAMPLE_SNAPSHOT.sections.debts!,
          items: [{ ...SAMPLE_SNAPSHOT.sections.debts!.items[0], paidThisMonth: 0 }]
        }
      }
    }
    const shown = withPendingMoney(base, view([waiting(repay(300))]))
    const debts = shown.sections.debts!
    expect(debts.items[0]).toMatchObject({
      balance: 8_530,
      paidThisMonth: 300,
      pending: { repaid: 1, changed: false }
    })
    expect(debts.summary.owe).toEqual({ UAH: 8_530, USD: 300 })
    expect(debts.summary.dueThisMonth).toEqual({ UAH: 226.5 })
    const all = tiles(shown, 'debts')
    expect(tile(all, 'Я винен')?.hint).toBe('Разом із 1 записом з телефона')
    expect(tile(all, 'Цього місяця')?.hint).toBe('Разом із 1 погашенням з телефона')
    expect(tile(all, 'Найближчий платіж')?.hint).toContain('оновиться після Vault')
  })

  it('closes a debt repaid in full and takes it out of the totals', () => {
    const shown = withPendingMoney(SAMPLE_SNAPSHOT, view([waiting(repay(8_830))]))
    const debts = shown.sections.debts!
    expect(debts.items[0].status).toBe('closed')
    expect(debts.summary).toMatchObject({ count: 0, owe: { UAH: 0, USD: 300 } })
  })

  it('does not count a repayment over the balance Vault will refuse, or one applied before the snapshot', () => {
    const over = withPendingMoney(SAMPLE_SNAPSHOT, view([waiting(repay(9_000))]))
    expect(over.sections.debts!.items[0]).toMatchObject({
      balance: 8_830,
      pending: { repaid: 0, changed: true }
    })
    const old = withPendingMoney(
      SAMPLE_SNAPSHOT,
      view(
        [],
        [applied(repay(300), { type: 'debtEntry', id: 'de1' }, SAMPLE_SNAPSHOT.createdAt - 5)]
      )
    )
    expect(old).toBe(SAMPLE_SNAPSHOT)
  })
})

describe('plans from the phone', () => {
  const plan: SectionData<'plans'>['items'][number] = {
    id: 'pl1',
    updatedAt: DEC(1),
    title: 'Ноутбук',
    kind: 'save',
    note: '',
    currency: 'UAH',
    start: '2026-12',
    deadline: '2027-06',
    status: 'fits',
    problem: null,
    target: 60_000,
    saved: 10_000,
    need: 50_000,
    monthly: 8_400,
    shortfall: 0,
    reachedAt: '2027-06',
    month: null
  }
  const withPlan: PhoneSnapshot = {
    ...SAMPLE_SNAPSHOT,
    sections: { ...SAMPLE_SNAPSHOT.sections, plans: { base: 'UAH', deficit: null, items: [plan] } }
  }
  const contribute = (amount: number, currency = 'UAH'): PhoneOp => ({
    type: 'plan.contribute',
    planId: 'pl1',
    amount,
    currency: currency as 'UAH',
    at: DEC(10),
    note: ''
  })

  it('adds money put aside in the plan’s currency to what is saved', () => {
    const shown = withPendingMoney(withPlan, view([waiting(contribute(2_000))]))
    expect(shown.sections.plans!.items[0]).toMatchObject({
      saved: 12_000,
      pending: { saved: 1, changed: false }
    })
    const card = sectionView('plans', shown.sections)!.groups[0].entries[0]
    expect(plain(card.progress?.label ?? '')).toContain('12 000')
    expect(card.marks?.map((m) => m.text)).toContain('З телефона')
  })

  it('only marks money put aside in another currency', () => {
    const shown = withPendingMoney(withPlan, view([waiting(contribute(50, 'USD'))]))
    expect(shown.sections.plans!.items[0]).toMatchObject({
      saved: 10_000,
      pending: { saved: 0, changed: true }
    })
  })
})
