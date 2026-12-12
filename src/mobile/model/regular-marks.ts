/**
 * «Отримано» and «Оплачено» made on this phone, over the snapshot: the occurrence shows as received (the payment as
 * paid) at once, while the mark waits for Vault and until a newer snapshot has it — as ticks in runs do (pending.ts).
 * A refused mark leaves the copy as Vault sent it.
 */
import { fmtMoney } from '@/lib/format/format'
import { occurrenceDue } from '@shared/domain/finance'
import {
  PHONE_OP_LABEL,
  type PhoneOp,
  type PhoneOpOf,
  type PhoneSnapshot
} from '@shared/domain/phone'
import { monthName } from './helpers'
import type { OutboxSnapshotView } from './pending'
import { occurrenceDay } from './regular'

type Receive = PhoneOpOf<'regular-income.receive'>
type Pay = PhoneOpOf<'subscription.pay'>

/** The marks with the phone or just applied (not refused), oldest first. */
function marksOf(view: OutboxSnapshotView): (Receive | Pay)[] {
  return [
    ...view.recent.map((a) => a.entry.op),
    ...view.entries.filter((e) => e.state !== 'rejected').map((e) => e.op)
  ].filter(
    (op): op is Receive | Pay =>
      op.type === 'regular-income.receive' || op.type === 'subscription.pay'
  )
}

export function withPhoneMarks(snapshot: PhoneSnapshot, view: OutboxSnapshotView): PhoneSnapshot {
  const marks = marksOf(view)
  if (!marks.length) return snapshot
  let { income, expenses } = snapshot.sections
  for (const op of marks) {
    if (op.type === 'regular-income.receive' && income?.regularMonths) {
      const month = op.key.slice(0, 7)
      income = {
        ...income,
        regularMonths: income.regularMonths.map((m) =>
          m.month !== month
            ? m
            : {
                ...m,
                rows: m.rows.map((r) =>
                  r.id === op.id && r.key === op.key && !r.received
                    ? { ...r, received: true, amount: op.amount, currency: op.currency }
                    : r
                )
              }
        )
      }
    } else if (op.type === 'subscription.pay' && expenses?.regularMonths) {
      expenses = {
        ...expenses,
        regularMonths: expenses.regularMonths.map((m) =>
          m.month !== op.month
            ? m
            : {
                ...m,
                rows: m.rows.map((r) =>
                  r.id === op.id && !r.paid ? { ...r, paid: true, paidAmount: op.amount } : r
                )
              }
        )
      }
    }
  }
  return { ...snapshot, sections: { ...snapshot.sections, income, expenses } }
}

/** A mark's card among the section's entries made here: whose it is, for when, the sum. */
export function markCard(
  op: PhoneOp,
  snapshot: PhoneSnapshot
): { title: string; hint: string; aside: string } | null {
  const label = PHONE_OP_LABEL[op.type]
  if (op.type === 'regular-income.receive') {
    const r = snapshot.sections.income?.regular?.find((x) => x.id === op.id)
    // A monthly income is marked for its month, a weekly or daily one for its day.
    const when = op.key.length > 7 ? occurrenceDay(occurrenceDue(op.key, 1)) : monthName(op.key)
    return {
      title: r?.title ?? label,
      hint: `${label} · ${when}`,
      aside: fmtMoney(op.amount, op.currency)
    }
  }
  if (op.type === 'subscription.pay') {
    const s = snapshot.sections.expenses?.regular.find((x) => x.id === op.id)
    return {
      title: s?.title ?? label,
      hint: `${label} · ${monthName(op.month)}`,
      aside: fmtMoney(op.amount, op.currency)
    }
  }
  return null
}
