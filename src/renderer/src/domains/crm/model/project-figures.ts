import type { Currency, ProjectSummary } from '@shared/domain/crm'
import type { RecordCardFigure } from '@/components/common/record/record-card'
import { fmtMoney, fmtPercent } from '@/lib/format/format'
import { moneyEntries } from '@/lib/format/money'
import { exact, moneyFigure } from './client-figures'
import { otherPaidNote } from './labels'

type Money = Partial<Record<Currency, number>>

/** «на руки після комісії 10%: 540,00 USD» — the share after the platform's fee, for the «Оплачено» tooltip. */
function feeNote(p: ProjectSummary): string | null {
  const net = moneyEntries(p.netPaid)
  if (p.billing === 'none' || p.effectiveFeePercent <= 0 || !net.length) return null
  return `на руки після комісії ${fmtPercent(p.effectiveFeePercent)}: ${exact(p.netPaid)}`
}

/**
 * «Оплачено» and «Чекаємо» of a project row, the same windows as the client card (moneyFigure: the project's
 * currency first, the others as «+N»). The second window turns into «Переплата» (paid past the fixed price) or
 * «Прострочено» (overdue payments; the tooltip keeps the whole sum still expected) — word and warn colour.
 * «Без оплати» has no money windows: the row says it in one window instead.
 */
export function projectFigures(p: ProjectSummary): RecordCardFigure[] {
  if (p.billing === 'none') return []
  const note = [otherPaidNote(p), feeNote(p)].filter(Boolean).join(' · ') || undefined
  const paid = moneyFigure('Оплачено', p.paid, p.currency, 'ще немає', { note })
  const own = (v: number): Money => ({ [p.currency]: v })
  const waiting = own(p.outstandingAmount)
  let second: RecordCardFigure
  if (p.billing === 'fixed' && p.fixedPrice > 0 && p.paidAmount > p.fixedPrice) {
    second = moneyFigure('Переплата', own(p.paidAmount - p.fixedPrice), p.currency, '', {
      tone: 'warn',
      note: `ціна ${fmtMoney(p.fixedPrice, p.currency)}`
    })
  } else if (p.overduePayments > 0 && moneyEntries(p.overdue).length > 0) {
    second = moneyFigure('Прострочено', p.overdue, p.currency, '', {
      tone: 'warn',
      note: moneyEntries(waiting).length ? `усього чекаємо ${exact(waiting)}` : undefined
    })
  } else second = moneyFigure('Чекаємо', waiting, p.currency, 'нічого')
  return [paid, second]
}
