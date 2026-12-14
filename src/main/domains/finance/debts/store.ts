import { eq, inArray, isNull } from 'drizzle-orm'
import type { Currency } from '@shared/domain/crm'
import {
  closedAtOf,
  CENT,
  debtLedger,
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
  type DebtKind,
  type RatePeriod
} from '@shared/domain/debts'
import { monthPayment, paymentDate, termsOf } from '@shared/domain/debt-estimates'
import { debtOverdue, repaidMonths } from '@shared/domain/debt-overdue'
import { debtEntries, debts } from '../../../db/schema'
import type { Orm } from '../../../db/client'
import type { EntityDescriptor } from '../../../core/registry'
import { SoftRepository } from '../../../core/soft-repository'
import { endOfDay, now, NotFoundError, UserError } from '../../../core/util'
import type { ModuleContext } from '../../context'
import { debtImpact } from '../delete-impact'
import { monthKey } from '../money'
import {
  DIRECTION_LABEL,
  KIND_LABEL,
  toEntry,
  type DebtHooks,
  type DebtRow,
  type EntryRow
} from './model'

export const MOVED_ERROR =
  'Валюту й напрям не можна змінити, коли є історія: минулі місяці перерахувалися б. Створіть новий борг'

/** Debt rows, their history and the checks every write goes through. */
export abstract class DebtsStore {
  readonly descriptor: EntityDescriptor
  protected readonly repo: SoftRepository<DebtRow, DebtRow>

  constructor(
    private readonly m: ModuleContext,
    protected readonly hooks: DebtHooks = {}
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
      // «Скасувати» rolls the row (start balance, «Станом на», currency) back past the checks of `update`: the same
      // checks run here, and throwing rolls the revert back — an older start must not leave the history before it or
      // turn a repayment into a silent overpayment.
      afterRevert: (row, before) => this.checkRevert(row as DebtRow, before as DebtRow),
      // Its history goes with it; payoff plans that chose it stay without it.
      deleteImpact: (ids) => debtImpact(m.db.orm, ids),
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

  protected get db(): Orm {
    return this.m.db.orm
  }

  /* ───────── reads ───────── */

  protected entriesOf(ids: string[]): Map<string, DebtEntry[]> {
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

  protected ledgerOf(
    row: DebtRow,
    entries?: DebtEntry[]
  ): ReturnType<typeof debtLedger<DebtEntry>> {
    return debtLedger(row.startBalance, entries ?? this.entriesOf([row.id]).get(row.id) ?? [])
  }

  protected toDebt(row: DebtRow, entries: DebtEntry[], at = now()): Debt {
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
    const required = open ? monthPayment(termsOf({ ...debt, balance: monthBase }), at) : null
    // Only the fields of the debt's kind: a payment day or a due date kept from another kind doesn't count.
    const payDay = kindField(debt, 'payDay')
    const dueAt = kindField(debt, 'dueAt')
    const nextDue = open && dueAt !== null ? dueAt : null
    const derived = {
      ...debt,
      balance,
      status,
      required: required || null,
      paidThisMonth,
      // Entered after this month's payment, with «уже сплачено»: the payment is inside the start balance.
      paidByStart: open && !!required && row.startPaid && monthKey(row.startAt) === month
    }
    // This month's payment already paid in full: the next one is next month's.
    let nextPay = open && payDay !== null ? paymentDate(payDay, at, 0) : null
    const left = dueLeft(derived)
    if (nextPay !== null && monthKey(nextPay) === month && left !== null && left <= CENT)
      nextPay = paymentDate(payDay, at, 1)
    // A missed payment day is in the past, so the next one alone would hide it: it goes first.
    const overdue = debtOverdue(derived, repaidMonths(rows), at)
    const terms = [overdue?.at, nextPay, nextDue].filter((x): x is number => x != null)
    return {
      ...derived,
      closedAt: closedAtOf(row.startBalance, row.startAt, rows),
      entryCount: rows.length,
      charged: r2(rows.reduce((s, e) => s + e.charged, 0)),
      nextDueAt: terms.length ? Math.min(...terms) : null,
      overdue
    }
  }

  /** Every live debt with its derived balance (debts are few: one pass, no per-row queries). */
  protected all(): Debt[] {
    const rows = this.db.select().from(debts).where(isNull(debts.deletedAt)).all()
    const entries = this.entriesOf(rows.map((r) => r.id))
    const at = now()
    return rows.map((r) => this.toDebt(r, entries.get(r.id) ?? [], at))
  }

  protected liveRow(id: string): DebtRow {
    const row = this.repo.row(id)
    if (!row) throw new NotFoundError('debt', id)
    return row
  }

  get(id: string): Debt | null {
    const row = this.repo.row(id)
    return row ? this.toDebt(row, this.entriesOf([id]).get(id) ?? []) : null
  }

  /* ───────── writes ───────── */

  /** Money owed to me has no card or installment; a kind's fields that don't apply are cleared. */
  protected checkKind(direction: string, kind: string): void {
    if (direction === 'owed' && !(OWED_KINDS as readonly string[]).includes(kind))
      throw new UserError('Для «Мені винні» доступні лише борг без відсотків і позика під відсоток')
  }

  /**
   * One entry's own rules: sums above 0, a repayment not dated ahead of today (money not paid yet would close months and
   * plans early) and its commission not bigger than the payment, another currency only with its name, a reconcile that
   * raised the balance says how much of the rise is interest (0 is an answer).
   */
  protected checkEntry(entry: EntryRow, explicitCharge: boolean): void {
    if (entry.kind !== 'reconcile' && !(entry.amount > 0))
      throw new UserError('Вкажіть суму більше 0')
    if (entry.kind === 'repay' && entry.at > endOfDay(now()))
      throw new UserError('Дата платежу — не пізніше сьогодні: внесіть його, коли гроші підуть')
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
  protected guarded<T>(debtId: string, overpay: boolean, write: () => T, ownEntry?: string): T {
    return this.m.db.tx(() => {
      const before = this.liveRow(debtId)
      const overBefore = overpaidRepays(
        before.startBalance,
        this.entriesOf([debtId]).get(debtId) ?? []
      )
      const result = write()
      this.checkHistory(this.liveRow(debtId), overBefore, overpay, ownEntry)
      this.repo.touch(debtId)
      return result
    })
  }

  /** The debt row as it is now against its whole history: nothing before «Станом на», no new overpayment. */
  private checkHistory(
    after: DebtRow,
    overBefore: ReturnType<typeof overpaidRepays>,
    overpay: boolean,
    ownEntry?: string
  ): void {
    const entries = this.entriesOf([after.id]).get(after.id) ?? []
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
  }

  /** «Скасувати» of an edit: the checks of `update` on the rolled-back row (the history itself is not reverted). */
  private checkRevert(row: DebtRow, before: DebtRow): void {
    this.checkKind(row.direction, row.kind)
    const entries = this.entriesOf([row.id]).get(row.id) ?? []
    if (entries.length && (row.currency !== before.currency || row.direction !== before.direction))
      throw new UserError(MOVED_ERROR)
    this.checkHistory(row, overpaidRepays(before.startBalance, entries), false)
  }

  /** A repayment's commission and a reconcile's interest part are kept; the rest only for a repayment; one currency is no exchange. */
  protected tidyEntry<T extends Partial<EntryRow>>(e: T, debt: DebtRow): T {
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
}
