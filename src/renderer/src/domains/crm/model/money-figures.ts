import type { Currency, ProjectSummary } from '@shared/domain/crm'
import type { RecordCardFigure } from '@/components/common/record/record-card'
import { fmtMoney, fmtMoneyCompact, fmtPercent } from '@/lib/format/format'
import { moneyEntries } from '@/lib/format/money'
import { otherPaidNote } from './labels'

type Money = Partial<Record<Currency, number>>

/** «400,00 USD + 50,00 EUR»: every currency exact, never added up. */
export const exactMoney = (m: Money): string =>
  moneyEntries(m)
    .map(([c, v]) => fmtMoney(v, c))
    .join(' + ')

/**
 * One window of money (RecordCard.Figures) for client cards and project rows: the first currency short
 * («100 млн USD»; `main` — the project's own currency goes first), the others as «+N» (never added up), the exact
 * sums and `note` in the tooltip. No money — the word instead of a zero.
 */
export function moneyFigure(
  label: string,
  value: Money,
  none: string,
  extra?: Pick<RecordCardFigure, 'tone'> & { note?: string | null; main?: Currency }
): RecordCardFigure {
  const entries = moneyEntries(value)
  const own = entries.findIndex(([c]) => c === extra?.main)
  if (own > 0) entries.unshift(...entries.splice(own, 1))
  const [first, ...rest] = entries
  if (!first) return { label, value: none, tone: 'muted' }
  return {
    label,
    value: fmtMoneyCompact(first[1], first[0]),
    more: rest.length || undefined,
    title: [exactMoney(value), extra?.note].filter(Boolean).join(' · '),
    tone: extra?.tone
  }
}

/** «На руки після комісії 10%: 540,00 USD» — the share after the platform's fee, for the «Оплачено» tooltip. */
function feeNote(p: ProjectSummary): string | null {
  const net = moneyEntries(p.netPaid)
  if (p.billing === 'none' || p.effectiveFeePercent <= 0 || !net.length) return null
  return `на руки після комісії ${fmtPercent(p.effectiveFeePercent)}: ${exactMoney(p.netPaid)}`
}

/**
 * «Оплачено» and «Чекаємо» of a project row, as on the client card. The second window turns into «Переплата» (paid
 * past the fixed price) or «Прострочено» (overdue payments; the tooltip keeps the whole sum still expected) — word and
 * warn colour. «Без оплати» has no money windows: the row says it in one window instead.
 */
export function projectFigures(p: ProjectSummary): RecordCardFigure[] {
  if (p.billing === 'none') return []
  const paid = moneyFigure('Оплачено', p.paid, 'ще немає', {
    main: p.currency,
    note: [otherPaidNote(p), feeNote(p)].filter(Boolean).join(' · ')
  })
  const own = (v: number): Money => ({ [p.currency]: v })
  const waiting = own(p.outstandingAmount)
  let second: RecordCardFigure
  if (p.billing === 'fixed' && p.fixedPrice > 0 && p.paidAmount > p.fixedPrice) {
    second = moneyFigure('Переплата', own(p.paidAmount - p.fixedPrice), '', {
      tone: 'warn',
      note: `ціна ${fmtMoney(p.fixedPrice, p.currency)}`
    })
  } else if (p.overduePayments > 0 && moneyEntries(p.overdue).length > 0) {
    second = moneyFigure('Прострочено', p.overdue, '', {
      tone: 'warn',
      main: p.currency,
      note: moneyEntries(waiting).length ? `усього чекаємо ${exactMoney(waiting)}` : null
    })
  } else second = moneyFigure('Чекаємо', waiting, 'нічого')
  return [paid, second]
}
