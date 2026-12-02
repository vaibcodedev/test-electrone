/**
 * Debts (Фінанси › Борги): a registry entity (trash, restore, Ctrl+K, pins, links, export) kept away from AI
 * (`aiPrivate`). The history is `debt_entries`; the balance and the interest that counts as an expense are derived from
 * it every time (shared/domain/debts), so a sum is never stored twice and can't drift.
 */
import { and, eq, inArray, isNull } from 'drizzle-orm'
import type { DebtsApi } from '@shared/api'
import type { Currency } from '@shared/domain/crm'
import type { Expense, MoneyByCurrency } from '@shared/domain/finance'
import {
  closedAtOf,
  CENT,
  debtCharges,
  debtEntryInputSchema,
  debtEntryPatchSchema,
  debtInputSchema,
  debtLedger,
  debtListQuerySchema,
  debtPatchSchema,
  dayStart,
  BEFORE_START_ERROR,
  debtStatus,
  dueLeft,
  kindField,
  newOverpayment,
  overpaidRepays,
  DEBT_ENTRY_LABEL,
  OWED_KINDS,
  r2,
  type Debt,
  type DebtDirection,
  type DebtEntry,
  type DebtEntryKind,
  type DebtEntryRow,
  type DebtKind,
  type DebtSummary,
  type RatePeriod
} from '@shared/domain/debts'
import { paymentDate, requiredPayment, scheduleStart, termsOf } from '@shared/domain/debt-estimates'
import {
  addMonths,
  type PlanContext,
  type PlanDebt,
  type PlanRepayment
} from '@shared/domain/plans'
import { FEED_COLOR, type CalendarItem } from '@shared/domain/calendar'
import { debtEntries, debts } from '../../db/schema'
import type { Orm } from '../../db/client'
import type { EntityDescriptor } from '../../core/registry'
import { SoftRepository } from '../../core/soft-repository'
import { addDays, newId, now, NotFoundError, UserError } from '../../core/util'
import { idArg, updateArgs, type ModuleContext } from '../context'
import { add, monthKey } from './money'
import { z } from 'zod'

type DebtRow = typeof debts.$inferSelect
type EntryRow = typeof debtEntries.$inferSelect

const KIND_LABEL: Record<DebtKind, string> = {
  plain: 'без відсотків',
  card: 'кредитка',
  installment: 'розстрочка',
  other: 'позика'
}
const DIRECTION_LABEL: Record<DebtDirection, string> = { owe: 'Я винен', owed: 'Мені винні' }
const CHARGE_TITLE: Record<DebtEntryKind, string> = {
  repay: 'Відсотки в платежі',
  borrow: 'Відсотки',
  interest: 'Відсотки',
  fee: 'Комісія',
  reconcile: 'Звірка залишку'
}

function toEntry(r: EntryRow): DebtEntry {
  return {
    ...r,
    kind: r.kind as DebtEntryKind,
    spentCurrency: (r.spentCurrency as Currency | null) ?? null
  }
}

/** What other parts of Фінанси do when a debt's history changes for good (finance plans keep spent money taken). */
export interface DebtHooks {
  /** Before a debt is purged with its history. */
  beforePurge?(debtId: string): void
  /** After a history entry was changed (inside the same transaction). */
  entryEdited?(
    before: { kind: string; amount: number; createdAt: number },
    after: { kind: string; amount: number; at: number; debtId: string; currency: Currency }
  ): void
}

export class Debts {
  readonly descriptor: EntityDescriptor
  private readonly repo: SoftRepository<DebtRow, DebtRow>

  constructor(
    private readonly m: ModuleContext,
    private readonly hooks: DebtHooks = {}
  ) {
    this.descriptor = {
      type: 'debt',
      table: debts,
      // Names, amounts and notes of debts never go to an AI provider (chat ШІ, tag suggestions).
      aiPrivate: true,
      searchDoc: (r) => ({ title: r.title, body: r.note }),
      summary: (r) => ({
        title: r.title,
        subtitle: `${DIRECTION_LABEL[r.direction as DebtDirection]} · ${KIND_LABEL[r.kind as DebtKind]}`
      }),
      onPurge: (r) => {
        this.hooks.beforePurge?.(r.id)
        this.db.delete(debtEntries).where(eq(debtEntries.debtId, r.id)).run()
      },
      // The history as a table in the Markdown export (JSON export has the rows themselves).
      exportBody: (r) => {
        const rows = this.ledgerOf(r as DebtRow).rows
        if (!rows.length) return []
        const day = (ts: number): string => new Date(ts).toLocaleDateString('uk-UA')
        return [
          '## Історія',
          '',
          '| Дата | Що | Сума | Залишок |',
          '|---|---|---|---|',
          ...rows.map(
            (e) =>
              `| ${day(e.at)} | ${DEBT_ENTRY_LABEL[e.kind]} | ${e.amount} ${r.currency} | ${e.balanceAfter} |`
          ),
          ''
        ]
      }
    }
    this.repo = new SoftRepository<DebtRow, DebtRow>(m.repo, this.descriptor, (r) => r)
  }

  private get db(): Orm {
    return this.m.db.orm
  }

  /* ───────── reads ───────── */

  private entriesOf(ids: string[]): Map<string, DebtEntry[]> {
    const out = new Map<string, DebtEntry[]>()
    for (let i = 0; i < ids.length; i += 500) {
      for (const e of this.db
        .select()
        .from(debtEntries)
        .where(inArray(debtEntries.debtId, ids.slice(i, i + 500)))
        .all()) {
        const list = out.get(e.debtId) ?? []
        list.push(toEntry(e))
        out.set(e.debtId, list)
      }
    }
    return out
  }

  private ledgerOf(row: DebtRow, entries?: DebtEntry[]): ReturnType<typeof debtLedger<DebtEntry>> {
    return debtLedger(row.startBalance, entries ?? this.entriesOf([row.id]).get(row.id) ?? [])
  }

  private toDebt(row: DebtRow, entries: DebtEntry[], at = now()): Debt {
    const { rows, balance } = this.ledgerOf(row, entries)
    const status = debtStatus(balance)
    const month = monthKey(at)
    const debt = {
      ...row,
      direction: row.direction as DebtDirection,
      kind: row.kind as DebtKind,
      currency: row.currency as Currency,
      ratePeriod: row.ratePeriod as RatePeriod
    }
    const open = status === 'open'
    const thisMonth = rows.filter(
      (e) => e.kind === 'repay' && (e.forMonth ?? monthKey(e.at)) === month
    )
    const paidThisMonth = r2(thisMonth.reduce((s, e) => s + e.amount, 0))
    // The month's payment is set by the balance it started from: paying it must not shrink «what is due».
    const monthBase = r2(balance + thisMonth.reduce((s, e) => s - e.delta, 0))
    const required = open ? requiredPayment(termsOf({ ...debt, balance: monthBase }), at) : null
    // Only the fields of the debt's kind: a payment day or a due date kept from another kind doesn't count.
    const payDay = kindField(debt, 'payDay')
    const dueAt = kindField(debt, 'dueAt')
    const nextPay = open && payDay !== null ? paymentDate(payDay, at, 0) : null
    const nextDue = open && dueAt !== null ? dueAt : null
    return {
      ...debt,
      balance,
      status,
      closedAt: closedAtOf(row.startBalance, row.startAt, rows),
      entryCount: rows.length,
      charged: r2(rows.reduce((s, e) => s + e.charged, 0)),
      required: required || null,
      paidThisMonth,
      // Entered after this month's payment, with «уже сплачено»: the payment is inside the start balance.
      paidByStart: open && !!required && row.startPaid && monthKey(row.startAt) === month,
      nextDueAt:
        nextPay !== null && nextDue !== null ? Math.min(nextPay, nextDue) : (nextPay ?? nextDue)
    }
  }

  /** Every live debt with its derived balance (debts are few: one pass, no per-row queries). */
  private all(): Debt[] {
    const rows = this.db.select().from(debts).where(isNull(debts.deletedAt)).all()
    const entries = this.entriesOf(rows.map((r) => r.id))
    const at = now()
    return rows.map((r) => this.toDebt(r, entries.get(r.id) ?? [], at))
  }

  private liveRow(id: string): DebtRow {
    const row = this.repo.row(id)
    if (!row) throw new NotFoundError('debt', id)
    return row
  }

  get(id: string): Debt | null {
    const row = this.repo.row(id)
    return row ? this.toDebt(row, this.entriesOf([id]).get(id) ?? []) : null
  }

  /**
   * What finance plans count from: open «Я винен» debts with the terms of their kind on today's balance (this month's
   * required payment and what is paid for it), and open «Мені винні» — shown, never counted as income.
   */
  forPlans(): { owe: PlanDebt[]; owed: PlanContext['owed'] } {
    const open = this.all().filter((d) => d.status === 'open')
    return {
      owe: open
        .filter((d) => d.direction === 'owe')
        .map((d) => ({
          ...termsOf(d),
          id: d.id,
          title: d.title,
          currency: d.currency,
          dueAt: kindField(d, 'dueAt'),
          required: d.required,
          // A payment inside the start balance is paid: the month never asks for it again.
          paidThisMonth: d.paidByStart
            ? Math.max(d.paidThisMonth, d.required ?? 0)
            : d.paidThisMonth,
          paidByStart: d.paidByStart
        })),
      owed: open
        .filter((d) => d.direction === 'owed')
        .map((d) => ({
          id: d.id,
          title: d.title,
          balance: d.balance,
          currency: d.currency,
          dueAt: kindField(d, 'dueAt')
        }))
    }
  }

  /**
   * Interest and fees of live «Я винен» debts dated in [from, to], as read-only expense rows (category «interest»).
   * The month totals, the year chart, the weekly review and the «Витрати» list read them through `expensesIn`.
   */
  chargesIn(from: number, to: number): Expense[] {
    const rows = this.db
      .select()
      .from(debts)
      .where(and(isNull(debts.deletedAt), eq(debts.direction, 'owe')))
      .all()
    const entries = this.entriesOf(rows.map((r) => r.id))
    const created = new Map<string, number>()
    for (const list of entries.values()) for (const e of list) created.set(e.id, e.createdAt)
    return rows.flatMap((r) =>
      debtCharges(
        {
          id: r.id,
          title: r.title,
          direction: 'owe',
          currency: r.currency as Currency,
          startBalance: r.startBalance
        },
        entries.get(r.id) ?? []
      )
        .filter((c) => c.at >= from && c.at <= to)
        .map((c) => ({
          id: c.entryId,
          title: `${CHARGE_TITLE[c.kind]}: ${c.debtTitle}`,
          amount: c.amount,
          currency: c.currency,
          category: 'interest' as const,
          at: c.at,
          subscriptionId: null,
          debtId: c.debtId,
          note: '',
          createdAt: created.get(c.entryId) ?? c.at
        }))
    )
  }

  /**
   * Repayments of «Я винен» debts recorded or dated since `since` — every debt, closed or in the trash too: money paid
   * from a payoff plan's «Уже відкладено» is gone whatever happened to the debt later (finance plans).
   */
  repaymentsSince(since: number): PlanRepayment[] {
    const rows = this.db.select().from(debts).where(eq(debts.direction, 'owe')).all()
    const byId = new Map(rows.map((r) => [r.id, r]))
    const from = dayStart(since)
    return [...this.entriesOf(rows.map((r) => r.id)).values()]
      .flat()
      .filter((e) => e.kind === 'repay' && (e.createdAt >= since || e.at >= from))
      .sort((a, b) => a.at - b.at || a.createdAt - b.createdAt)
      .map((e) => {
        const d = byId.get(e.debtId)!
        return {
          id: e.id,
          debtId: e.debtId,
          debtTitle: d.title,
          currency: d.currency as Currency,
          at: e.at,
          amount: e.amount,
          charge: e.charge,
          spent: e.spent,
          spentCurrency: e.spentCurrency,
          forMonth: e.forMonth,
          createdAt: e.createdAt,
          trashed: d.deletedAt !== null
        }
      })
  }

  /**
   * Principal repaid on live «Я винен» debts in [from, to], per currency — the weekly review. Never an expense: only the
   * interest part of a payment is (`chargesIn`).
   */
  repaidIn(from: number, to: number): MoneyByCurrency {
    const rows = this.db
      .select()
      .from(debts)
      .where(and(isNull(debts.deletedAt), eq(debts.direction, 'owe')))
      .all()
    const entries = this.entriesOf(rows.map((r) => r.id))
    const out: MoneyByCurrency = {}
    for (const r of rows)
      for (const e of this.ledgerOf(r, entries.get(r.id) ?? []).rows)
        if (e.kind === 'repay' && e.at >= from && e.at <= to && e.delta < 0)
          add(out, r.currency as Currency, -e.delta)
    return out
  }

  /**
   * Calendar: the monthly payment day of an open «Я винен» debt (done once that month's payment is recorded, or is inside
   * the start balance) and the due date of any open debt. Months before the debt was entered have no payment.
   */
  calendarFeed(from: number, to: number): CalendarItem[] {
    const items: CalendarItem[] = []
    const current = monthKey(now())
    const list = this.all()
    const entries = this.entriesOf(list.map((d) => d.id))
    for (const d of list) {
      if (d.status !== 'open') continue
      const route = `/finance/debts?open=${d.id}`
      const dueAt = kindField(d, 'dueAt')
      if (dueAt !== null && dueAt >= from && dueAt <= to)
        items.push({
          key: `debt-due:${d.id}`,
          source: 'finance',
          ref: { type: 'debt', id: d.id },
          route,
          title: `${d.direction === 'owe' ? 'Повернути борг' : 'Мають повернути'}: ${d.title}`,
          startAt: dueAt,
          endAt: null,
          allDay: true,
          color: FEED_COLOR.finance,
          done: false
        })
      const payDay = kindField(d, 'payDay')
      if (d.direction !== 'owe' || d.required === null || payDay === null) continue
      const startMonth = monthKey(d.startAt)
      const lastPay =
        d.kind === 'installment' && d.paymentsLeft !== null
          ? paymentDate(payDay, scheduleStart(d), d.paymentsLeft - 1)
          : dueAt
      const paidMonths = new Set(
        (entries.get(d.id) ?? [])
          .filter((e) => e.kind === 'repay')
          .map((e) => e.forMonth ?? monthKey(e.at))
      )
      for (let m = monthKey(from); ; m = addMonths(m, 1)) {
        const [y, mm] = m.split('-').map(Number)
        const day = new Date(
          y,
          mm - 1,
          Math.min(payDay, new Date(y, mm, 0).getDate()),
          12
        ).getTime()
        if (day > to) break
        if (day < from || m < startMonth || (lastPay !== null && day > addDays(lastPay, 1)))
          continue
        const paid = paidMonths.has(m) || (m === startMonth && d.startPaid)
        items.push({
          key: `debt-pay:${d.id}:${m}`,
          source: 'finance',
          ref: { type: 'debt', id: d.id },
          route,
          title: `Платіж за боргом: ${d.title}${m === current ? ` · ≈ ${d.required} ${d.currency}` : ''}`,
          startAt: day,
          endAt: null,
          allDay: true,
          color: FEED_COLOR.finance,
          done: paid
        })
      }
    }
    return items
  }

  /**
   * Morning reminder: open «Я винен» debts whose monthly payment is due today and not paid yet, or that are due today.
   * A count only: names and sums of debts never go into a system notification.
   */
  dueToday(at: number): number {
    const d0 = new Date(at)
    const day = d0.getDate()
    const last = new Date(d0.getFullYear(), d0.getMonth() + 1, 0).getDate()
    const start = dayStart(at)
    let n = 0
    for (const d of this.all()) {
      if (d.status !== 'open' || d.direction !== 'owe') continue
      const dueAt = kindField(d, 'dueAt')
      const payDay = kindField(d, 'payDay')
      const left = dueLeft(d)
      const payToday =
        payDay !== null &&
        Math.min(payDay, last) === day &&
        left !== null &&
        left > CENT &&
        dayStart(d.startAt) < start
      if (payToday || (dueAt !== null && dayStart(dueAt) === start)) n++
    }
    return n
  }

  summary(): DebtSummary {
    const list = this.all()
    const open = list.filter((d) => d.status === 'open')
    const owe: MoneyByCurrency = {}
    const owed: MoneyByCurrency = {}
    const dueThisMonth: MoneyByCurrency = {}
    let next: DebtSummary['next'] = null
    for (const d of open) {
      add(d.direction === 'owe' ? owe : owed, d.currency, d.balance)
      if (d.direction !== 'owe') continue
      const left = dueLeft(d)
      if (left !== null && left > CENT) add(dueThisMonth, d.currency, left)
      if (d.nextDueAt !== null && (!next || d.nextDueAt < next.at)) {
        const dueAt = kindField(d, 'dueAt')
        const byDate = dueAt !== null && d.nextDueAt === dueAt && d.required === null
        next = {
          id: d.id,
          title: d.title,
          at: d.nextDueAt,
          amount: byDate ? d.balance : d.required,
          currency: d.currency
        }
      }
    }
    return {
      count: open.length,
      owe,
      owed,
      dueThisMonth,
      next,
      closedCount: list.filter((d) => d.status !== 'open').length
    }
  }

  /* ───────── writes ───────── */

  /** Money owed to me has no card or installment; a kind's fields that don't apply are cleared. */
  private checkKind(direction: string, kind: string): void {
    if (direction === 'owed' && !(OWED_KINDS as readonly string[]).includes(kind))
      throw new UserError('Для «Мені винні» доступні лише борг без відсотків і позика під відсоток')
  }

  /**
   * One entry's own rules: sums above 0, a repayment's commission not bigger than the payment, another currency only
   * with its name, a reconcile that raised the balance says how much of the rise is interest (0 is an answer).
   */
  private checkEntry(entry: EntryRow, explicitCharge: boolean): void {
    if (entry.kind !== 'reconcile' && !(entry.amount > 0))
      throw new UserError('Вкажіть суму більше 0')
    if (entry.kind === 'repay' && entry.charge !== null && entry.charge > entry.amount)
      throw new UserError('Відсотки й комісія не можуть бути більшими за весь платіж')
    if (entry.spent !== null && entry.spentCurrency === null)
      throw new UserError('Вкажіть валюту, яку витратили на платіж')
    if (entry.kind === 'reconcile' && explicitCharge && entry.charge === null) {
      const debt = this.liveRow(entry.debtId)
      const row = this.ledgerOf(debt).rows.find((r) => r.id === entry.id)
      const before = row ? r2(row.balanceAfter - row.delta) : 0
      if (r2(entry.amount - Math.max(0, before)) > CENT)
        throw new UserError('Вкажіть, яка частина різниці — відсотки й комісії (можна 0)')
    }
  }

  /**
   * Runs a write of a debt's history or start inside one transaction, then checks the whole debt again: no entry before
   * «Станом на», and no repayment that became bigger than the balance (a backdated payment, a borrowing deleted or made
   * smaller, a lower start balance) unless the person chose to keep the overpayment. Throwing rolls the write back.
   */
  private guarded<T>(debtId: string, overpay: boolean, write: () => T, ownEntry?: string): T {
    return this.m.db.tx(() => {
      const before = this.liveRow(debtId)
      const overBefore = overpaidRepays(
        before.startBalance,
        this.entriesOf([debtId]).get(debtId) ?? []
      )
      const result = write()
      const after = this.liveRow(debtId)
      const entries = this.entriesOf([debtId]).get(debtId) ?? []
      const start = dayStart(after.startAt)
      if (entries.some((e) => e.at < start)) throw new UserError(BEFORE_START_ERROR)
      const news = overpay
        ? null
        : newOverpayment(overBefore, overpaidRepays(after.startBalance, entries))
      if (news)
        throw new UserError(
          news.id === ownEntry
            ? 'Платіж більший за залишок. Оберіть: закрити борг на суму залишку або залишити переплату'
            : ownEntry
              ? 'Тоді пізніший платіж стане більшим за залишок боргу. Оберіть «Залишити переплату» або змініть суму'
              : 'Тоді один із платежів стане більшим за залишок боргу. Спершу змініть або видаліть цей платіж'
        )
      this.repo.touch(debtId)
      return result
    })
  }

  /** A repayment's commission and a reconcile's interest part are kept; the rest only for a repayment; one currency is no exchange. */
  private tidyEntry<T extends Partial<EntryRow>>(e: T, debt: DebtRow): T {
    const repay = e.kind === 'repay'
    const sameCurrency = e.spentCurrency === debt.currency
    return {
      ...e,
      charge: repay || e.kind === 'reconcile' ? (e.charge ?? null) : null,
      spent: repay && !sameCurrency && e.spent ? e.spent : null,
      spentCurrency: repay && !sameCurrency && e.spent ? e.spentCurrency : null,
      forMonth: repay ? (e.forMonth ?? null) : null
    }
  }

  api(): DebtsApi {
    return {
      list: async (query) => {
        const q = debtListQuerySchema.parse(query ?? {})
        const status = q.status ?? 'open'
        const text = q.search?.trim().toLocaleLowerCase('uk')
        const list = this.all()
          .filter((d) => !q.direction || d.direction === q.direction)
          .filter((d) =>
            status === 'all' ? true : status === 'open' ? d.status === 'open' : d.status !== 'open'
          )
          .filter(
            (d) =>
              !text ||
              d.title.toLocaleLowerCase('uk').includes(text) ||
              d.note.toLocaleLowerCase('uk').includes(text)
          )
          // Open: the nearest payment first, then the biggest; closed: the latest closed first.
          .sort((a, b) =>
            a.status === 'open' && b.status === 'open'
              ? (a.nextDueAt ?? Infinity) - (b.nextDueAt ?? Infinity) ||
                b.balance - a.balance ||
                a.title.localeCompare(b.title, 'uk')
              : a.status === 'open'
                ? -1
                : b.status === 'open'
                  ? 1
                  : (b.closedAt ?? 0) - (a.closedAt ?? 0)
          )
        const offset = q.offset ?? 0
        return list.slice(offset, q.limit ? offset + q.limit : undefined)
      },
      get: async (id) => this.get(idArg.parse(id)),
      summary: async () => this.summary(),
      history: async (id) => {
        const row = this.liveRow(idArg.parse(id))
        const rows: DebtEntryRow[] = this.ledgerOf(row).rows
        return [...rows].reverse()
      },
      create: async (input) => {
        const data = debtInputSchema.parse(input)
        this.checkKind(data.direction, data.kind)
        const row = this.repo.insert(data)
        return this.toDebt(row, [])
      },
      update: async (args) => {
        const { id, patch } = updateArgs(debtPatchSchema).parse(args)
        const cur = this.liveRow(id)
        this.checkKind(patch.direction ?? cur.direction, patch.kind ?? cur.kind)
        const moved =
          (patch.currency !== undefined && patch.currency !== cur.currency) ||
          (patch.direction !== undefined && patch.direction !== cur.direction)
        if (moved && (this.entriesOf([id]).get(id) ?? []).length)
          throw new UserError(
            'Валюту й напрям не можна змінити, коли є історія: минулі місяці перерахувалися б. Створіть новий борг'
          )
        this.guarded(id, false, () => this.repo.patch(id, patch))
        return this.get(id)!
      },
      remove: async (id) => this.repo.softDelete(idArg.parse(id)),
      addEntry: async (input) => {
        const { overpay, ...rest } = z
          .object({ ...debtEntryInputSchema.shape, overpay: z.boolean().optional() })
          .parse(input)
        const debt = this.liveRow(rest.debtId)
        const ts = now()
        const id = newId()
        return this.guarded(
          debt.id,
          !!overpay,
          () => {
            const row = this.db
              .insert(debtEntries)
              .values(this.tidyEntry({ ...rest, id, createdAt: ts, updatedAt: ts }, debt))
              .returning()
              .get()
            this.checkEntry(row, true)
            return toEntry(row)
          },
          id
        )
      },
      updateEntry: async (args) => {
        const { id, patch, overpay } = z
          .object({ id: idArg, patch: debtEntryPatchSchema, overpay: z.boolean().optional() })
          .parse(args)
        const cur = this.db.select().from(debtEntries).where(eq(debtEntries.id, id)).get()
        if (!cur) throw new NotFoundError('Запис історії', id)
        const debt = this.liveRow(cur.debtId)
        // An old reconcile without an interest part is asked for one only when its figure or kind is changed.
        const explicit =
          patch.amount !== undefined || patch.kind !== undefined || patch.charge !== undefined
        return this.guarded(
          debt.id,
          !!overpay,
          () => {
            const row = this.db
              .update(debtEntries)
              .set({ ...this.tidyEntry({ ...cur, ...patch }, debt), id: cur.id, updatedAt: now() })
              .where(eq(debtEntries.id, id))
              .returning()
              .get()
            this.checkEntry(row, explicit)
            this.hooks.entryEdited?.(cur, { ...row, currency: debt.currency as Currency })
            return toEntry(row)
          },
          id
        )
      },
      removeEntry: async (id) => {
        const cur = this.db
          .select()
          .from(debtEntries)
          .where(eq(debtEntries.id, idArg.parse(id)))
          .get()
        if (!cur) return
        this.guarded(cur.debtId, false, () =>
          this.db.delete(debtEntries).where(eq(debtEntries.id, cur.id)).run()
        )
      }
    }
  }
}
