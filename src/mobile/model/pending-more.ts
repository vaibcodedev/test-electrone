/**
 * The phone's money entries in «На життя» and «Гроші на платформах» before Vault has them (pending-money.ts): an
 * expense added here counts against its category's limit of its month and currency (as Vault's `livingRows`: regular
 * payments and debts never do), a withdrawal from a platform in the platform's currency comes off its balance (as the
 * overview counts it). Only entries the snapshot surely lacks (`sure`) count; the rest wait for Vault.
 */
import { r2 } from '@shared/domain/debts'
import type { PhoneOpOf, SectionData, SnapshotSections } from '@shared/domain/phone'
import { monthOf } from '@shared/domain/plans/months'
import type { MonthEffect, PendingOp } from './pending-money'

type Living = NonNullable<SectionData<'expenses'>['living']>
type Platforms = NonNullable<SectionData<'income'>['platforms']>

export function withPendingLiving(living: Living, list: readonly PendingOp[]): Living {
  let out = living
  for (const { op, sure } of list) {
    if (op.type !== 'expense.create' || !sure) continue
    const month = monthOf(op.at)
    out = out.map((m) =>
      m.month !== month
        ? m
        : {
            ...m,
            rows: m.rows.map((r) =>
              r.category === op.category && r.currency === op.currency
                ? { ...r, spent: r2(r.spent + op.amount), pending: (r.pending ?? 0) + 1 }
                : r
            ),
            spent: m.rows.some((r) => r.category === op.category && r.currency === op.currency)
              ? { ...m.spent, [op.currency]: r2((m.spent[op.currency] ?? 0) + op.amount) }
              : m.spent
          }
    )
  }
  return out
}

export function withPendingPlatforms(platforms: Platforms, list: readonly PendingOp[]): Platforms {
  let out = platforms
  for (const { op, sure } of list) {
    if (op.type !== 'withdrawal.create' || !sure || op.platformId === null) continue
    out = out.map((p) =>
      p.platformId === op.platformId && p.currency === op.currency
        ? { ...p, balance: r2(p.balance - op.amount), pending: (p.pending ?? 0) + 1 }
        : p
    )
  }
  return out
}

/**
 * What a withdrawal and a debt entry do to the month totals: a withdrawal's fee comes off the profit; interest on a debt
 * I owe is an expense of its month (`interest`, read only) — more borrowed is no expense.
 */
export function moreEffect(
  p: PendingOp,
  op: PhoneOpOf<'withdrawal.create' | 'debt.entry'>,
  s: SnapshotSections
): { effect?: MonthEffect; changed?: string[] } {
  const month = monthOf(op.at)
  if (op.type === 'withdrawal.create') {
    if (!(op.fee > 0)) return {}
    return p.sure
      ? { effect: { month, side: 'fee', amount: op.fee, currency: op.currency } }
      : { changed: [month] }
  }
  const debt = s.debts?.items.find((d) => d.id === op.debtId)
  if (op.kind !== 'interest' || !debt || debt.direction === 'owed') return {}
  return p.sure
    ? {
        effect: {
          month,
          side: 'expenses',
          category: 'interest',
          amount: op.amount,
          currency: debt.currency
        }
      }
    : { changed: [month] }
}
