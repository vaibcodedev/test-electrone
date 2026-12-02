/**
 * Debts (Фінанси › Борги): a registry entity (trash, restore, Ctrl+K, pins, links, export) kept away from AI
 * (`aiPrivate`). The history is `debt_entries`; the balance and the interest that counts as an expense are derived from
 * it every time (shared/domain/debts), so a sum is never stored twice and can't drift.
 */

import { eq } from 'drizzle-orm'
import type { DebtsApi } from '@shared/api'
import type { Currency } from '@shared/domain/crm'
import {
  debtEntryInputSchema,
  debtEntryPatchSchema,
  debtInputSchema,
  debtListQuerySchema,
  debtPatchSchema,
  type DebtEntryRow
} from '@shared/domain/debts'
import { debtEntries } from '../../../db/schema'
import { newId, now, NotFoundError, UserError } from '../../../core/util'
import { idArg, updateArgs } from '../../context'
import { z } from 'zod'
import { toEntry } from './model'
import { DebtsReports } from './reports'

export class Debts extends DebtsReports {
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

export type { DebtHooks } from './model'
