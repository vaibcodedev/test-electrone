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
  debtStatus,
  DEBT_ENTRY_LABEL,
  OWED_KINDS,
  r2,
  repayOverBalance,
  type Debt,
  type DebtDirection,
  type DebtEntry,
  type DebtEntryKind,
  type DebtEntryRow,
  type DebtKind,
  type DebtSummary,
  type RatePeriod
} from '@shared/domain/debts'
import { paymentDate, requiredPayment, termsOf } from '@shared/domain/debt-estimates'
import { debtEntries, debts } from '../../db/schema'
import type { Orm } from '../../db/client'
import type { EntityDescriptor } from '../../core/registry'
import { SoftRepository } from '../../core/soft-repository'
import { newId, now, NotFoundError, UserError } from '../../core/util'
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

export class Debts {
  readonly descriptor: EntityDescriptor
  private readonly repo: SoftRepository<DebtRow, DebtRow>

  constructor(private readonly m: ModuleContext) {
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
    const required = open ? requiredPayment(termsOf({ ...debt, balance }), at) : null
    const paidThisMonth = r2(
      rows
        .filter((e) => e.kind === 'repay' && (e.forMonth ?? monthKey(e.at)) === month)
        .reduce((s, e) => s + e.amount, 0)
    )
    const nextPay = open && row.payDay !== null ? paymentDate(row.payDay, at, 0) : null
    const nextDue = open && row.dueAt !== null ? row.dueAt : null
    return {
      ...debt,
      balance,
      status,
      closedAt: closedAtOf(row.startBalance, row.startAt, rows),
      entryCount: rows.length,
      charged: r2(rows.reduce((s, e) => s + e.charged, 0)),
      required: required || null,
      paidThisMonth,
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
      if (d.required) {
        const left = r2(d.required - d.paidThisMonth)
        if (left > CENT) add(dueThisMonth, d.currency, left)
      }
      if (d.nextDueAt !== null && (!next || d.nextDueAt < next.at)) {
        const byDate = d.dueAt !== null && d.nextDueAt === d.dueAt && d.required === null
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
   * One entry checked against its debt: sums above 0, a commission only inside a repayment and not bigger than it,
   * another currency only with its name, a repayment over the balance only when the person chose to keep the
   * overpayment. Runs inside the write's transaction: throwing rolls it back.
   */
  private checkEntry(debt: DebtRow, entry: EntryRow, overpay: boolean): void {
    if (entry.kind !== 'reconcile' && !(entry.amount > 0))
      throw new UserError('Вкажіть суму більше 0')
    if (entry.charge !== null && entry.charge > entry.amount)
      throw new UserError('Відсотки й комісія не можуть бути більшими за весь платіж')
    if (entry.spent !== null && entry.spentCurrency === null)
      throw new UserError('Вкажіть валюту, яку витратили на платіж')
    if (overpay) return
    const all = this.entriesOf([debt.id]).get(debt.id) ?? []
    if (repayOverBalance(debt.startBalance, all, entry.id) !== null)
      throw new UserError(
        'Платіж більший за залишок. Оберіть: закрити борг на суму залишку або залишити переплату'
      )
  }

  /** Fields only a repayment has are cleared for other kinds; the same currency as the debt is no exchange. */
  private tidyEntry<T extends Partial<EntryRow>>(e: T, debt: DebtRow): T {
    const repay = e.kind === 'repay'
    const sameCurrency = e.spentCurrency === debt.currency
    return {
      ...e,
      charge: repay && e.charge ? e.charge : null,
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
        this.repo.patch(id, patch)
        return this.get(id)!
      },
      remove: async (id) => this.repo.softDelete(idArg.parse(id)),
      addEntry: async (input) => {
        const { overpay, ...rest } = z
          .object({ ...debtEntryInputSchema.shape, overpay: z.boolean().optional() })
          .parse(input)
        const debt = this.liveRow(rest.debtId)
        const ts = now()
        return this.m.db.tx(() => {
          const row = this.db
            .insert(debtEntries)
            .values(this.tidyEntry({ ...rest, id: newId(), createdAt: ts, updatedAt: ts }, debt))
            .returning()
            .get()
          this.checkEntry(debt, row, !!overpay)
          this.repo.touch(debt.id)
          return toEntry(row)
        })
      },
      updateEntry: async (args) => {
        const { id, patch, overpay } = z
          .object({ id: idArg, patch: debtEntryPatchSchema, overpay: z.boolean().optional() })
          .parse(args)
        const cur = this.db.select().from(debtEntries).where(eq(debtEntries.id, id)).get()
        if (!cur) throw new NotFoundError('Запис історії', id)
        const debt = this.liveRow(cur.debtId)
        return this.m.db.tx(() => {
          const row = this.db
            .update(debtEntries)
            .set({ ...this.tidyEntry({ ...cur, ...patch }, debt), id: cur.id, updatedAt: now() })
            .where(eq(debtEntries.id, id))
            .returning()
            .get()
          this.checkEntry(debt, row, !!overpay)
          this.repo.touch(debt.id)
          return toEntry(row)
        })
      },
      removeEntry: async (id) => {
        const cur = this.db
          .select()
          .from(debtEntries)
          .where(eq(debtEntries.id, idArg.parse(id)))
          .get()
        if (!cur) return
        this.m.db.tx(() => {
          this.db.delete(debtEntries).where(eq(debtEntries.id, cur.id)).run()
          this.repo.touch(cur.debtId)
        })
      }
    }
  }
}
