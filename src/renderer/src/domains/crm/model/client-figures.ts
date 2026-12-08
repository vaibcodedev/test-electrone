import type { ClientSummary, Currency } from '@shared/domain/crm'
import type { RecordCardFigure } from '@/components/common/record/record-card'
import { fmtMoney, fmtMoneyShort, plural } from '@/lib/format/format'
import { moneyEntries, splitMoney } from '@/lib/format/money'

type Money = Partial<Record<Currency, number>>

export const exact = (m: Money): string =>
  moneyEntries(m)
    .map(([c, v]) => fmtMoney(v, c))
    .join(' + ')

/**
 * One window of money: the client's own currency first (else the CURRENCIES order), short («12 400 USD», «100 млн
 * USD»), the other currencies as «+N» (never added up), the exact sums in the tooltip. No money — `none` in words.
 */
export function moneyFigure(
  label: string,
  value: Money,
  currency: Currency,
  none: string,
  extra?: Pick<RecordCardFigure, 'tone'> & { note?: string }
): RecordCardFigure {
  const { main, rest } = splitMoney(value, currency)
  if (!main) return { label, value: none, tone: 'muted' }
  return {
    label,
    value: fmtMoneyShort(main[1], main[0]),
    more: rest.length || undefined,
    title: [exact(value), extra?.note].filter(Boolean).join(' · '),
    tone: extra?.tone
  }
}

/**
 * «Оплачено» and «Чекаємо» of a client tile; with overdue payments the second window says «Прострочено» (word and
 * warn colour) and its tooltip keeps the whole sum still expected — when there is one: an overdue payment in another
 * currency than its project's (or of a project without billing) is not in `outstanding`. Waiting for money is the
 * usual state: no colour for it. No projects — no windows, the card says «Проєктів ще немає».
 */
export function clientFigures(c: ClientSummary): RecordCardFigure[] {
  if (!c.projectCount) return []
  const overdue = c.overduePayments > 0 && moneyEntries(c.overdue).length > 0
  const waiting = moneyEntries(c.outstanding).length > 0
  return [
    moneyFigure('Оплачено', c.paid, c.currency, 'ще немає'),
    overdue
      ? moneyFigure('Прострочено', c.overdue, c.currency, '', {
          tone: 'warn',
          note: waiting ? `усього чекаємо ${exact(c.outstanding)}` : undefined
        })
      : moneyFigure('Чекаємо', c.outstanding, c.currency, 'нічого')
  ]
}

/** «1 проєкт у роботі», «2 у роботі з 3», «3 проєкти»; nothing without projects — the window says it. */
export function clientProjectsLine(c: ClientSummary): string | null {
  if (!c.projectCount) return null
  const all = `${c.projectCount} ${plural(c.projectCount, ['проєкт', 'проєкти', 'проєктів'])}`
  if (!c.activeProjectCount) return all
  if (c.activeProjectCount === c.projectCount) return `${all} у роботі`
  return `${c.activeProjectCount} у роботі з ${c.projectCount}`
}
