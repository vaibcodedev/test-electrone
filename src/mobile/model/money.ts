/**
 * More of Фінанси on the phone, as Vault's pages show it: «Виплати з платформ» and «Гроші на платформах» (Доходи),
 * «На життя» of a month (Витрати), read only. Limits and balances are not records: their cards live among the month
 * records (finance.ts MONTH_RECORDS) and only a month's view shows them (filters/money.ts).
 */
import { fmtRate } from '@/lib/format/money'
import { EXPENSE_CATEGORY_LABEL } from '@shared/domain/finance'
import type { SectionData } from '@shared/domain/phone'
import {
  day,
  entry,
  facts,
  fromPhone,
  labelOf,
  monthName,
  PHONE_MARK,
  prose,
  sum,
  sums
} from './helpers'
import type { Entry } from './types'

export const WITHDRAWAL_PREFIX = 'w-'
export const BALANCE_PREFIX = 'pb-'
export const LIVING_PREFIX = 'l-'

/** Where a withdrawal came from when not from a platform (the desktop's «Інше»). */
export const OTHER_SOURCE = 'Інше'

type Income = SectionData<'income'>
export type Withdrawal = NonNullable<Income['withdrawals']>[number]
export type PlatformBalance = NonNullable<Income['platforms']>[number]
export type LivingMonth = NonNullable<SectionData<'expenses'>['living']>[number]
type LivingRow = LivingMonth['rows'][number]

const fromOf = (w: Withdrawal): string =>
  w.platformName ?? (w.platformId ? 'Платформа' : OTHER_SOURCE)

/** One withdrawal: what came in, and under it what left the platform and the fee. */
export function withdrawalEntry(w: Withdrawal): Entry {
  const exchange = w.currency !== w.receivedCurrency
  const out = `Виведено ${sum(w.amount, w.currency)}${w.fee ? ` · комісія ${sum(w.fee, w.currency)}` : ''}`
  return entry({
    key: `${WITHDRAWAL_PREFIX}${w.id}`,
    title: fromOf(w),
    hint: [day(w.at), w.method].filter(Boolean).join(' · '),
    aside: sum(w.received, w.receivedCurrency),
    marks: [{ text: w.platformId ? 'З платформи' : OTHER_SOURCE, tone: 'outline' }],
    blocks: [
      {
        type: 'hero',
        label: 'Надійшло',
        value: sum(w.received, w.receivedCurrency),
        aside: day(w.at),
        caption: out
      },
      ...facts([
        { label: 'Звідки', value: fromOf(w) },
        { label: 'Виведено', value: sum(w.amount, w.currency) },
        { label: 'Комісія за виплату', value: w.fee ? sum(w.fee, w.currency) : '' },
        {
          label: 'Курс',
          value: exchange ? `1 ${w.currency} = ${fmtRate(w.rate)} ${w.receivedCurrency}` : ''
        },
        { label: 'Спосіб', value: w.method }
      ]),
      ...prose(w.note, 'Нотатка')
    ]
  })
}

/** «Гроші на платформах»: earned there minus withdrawn (only the platform's own currency). */
export function balanceEntry(b: PlatformBalance): Entry {
  const phone = fromPhone(b.pending ?? 0)
  return entry({
    key: `${BALANCE_PREFIX}${b.platformId}`,
    title: b.name,
    hint: phone ?? 'Зароблено мінус виведено',
    aside: sum(b.balance, b.currency),
    marks: b.pending ? [PHONE_MARK] : undefined,
    blocks: [
      {
        type: 'hero',
        label: 'Гроші на платформі',
        value: sum(b.balance, b.currency),
        caption: [
          `Оплати за проєктами на ${b.name} мінус виплати з неї (лише в ${b.currency}).`,
          phone
        ]
          .filter(Boolean)
          .join(' ')
      }
    ]
  })
}

/** A balance worth a card: as the desktop, not a few cents left over. */
export const showsBalance = (b: PlatformBalance): boolean => Math.abs(b.balance) >= 0.01

/** One limit of «На життя» in a month: spent of the limit, what is left or over. */
export function livingEntry(month: string, r: LivingRow): Entry {
  const label = labelOf(EXPENSE_CATEGORY_LABEL, r.category)
  const left = Math.round((r.limit - r.spent) * 100) / 100
  const over = left < 0
  const spent = `Витрачено ${sum(r.spent, r.currency)} з ${sum(r.limit, r.currency)}`
  const rest = over
    ? `Понад ліміт на ${sum(-left, r.currency)}`
    : `Лишилось ${sum(left, r.currency)}`
  const others = sums(r.otherCurrencies)
  const phone = fromPhone(r.pending ?? 0)
  return entry({
    key: `${LIVING_PREFIX}${r.limitId}@${month}`,
    title: label,
    hint: rest,
    aside: sum(r.limit, r.currency),
    marks: [
      ...(over ? [{ text: 'Понад ліміт', tone: 'warn' as const }] : []),
      ...(r.pending ? [PHONE_MARK] : [])
    ],
    progress: {
      done: Math.min(r.spent, r.limit),
      total: r.limit,
      continuous: true,
      label: spent
    },
    blocks: [
      {
        type: 'hero',
        label: `На життя · ${monthName(month)}`,
        value: sum(r.spent, r.currency),
        aside: `ліміт ${sum(r.limit, r.currency)}`,
        caption: [rest, phone].filter(Boolean).join('. '),
        progress: {
          done: Math.min(r.spent, r.limit),
          total: r.limit,
          continuous: true,
          label: spent
        }
      },
      ...facts([
        { label: 'Ще в інших валютах', value: others },
        { label: 'Що рахується', value: 'Витрати категорії, крім регулярних платежів' }
      ])
    ]
  })
}

/** «На життя» of every month in the copy (the month's view picks its own). */
export const livingEntries = (living: readonly LivingMonth[]): Entry[] =>
  living.flatMap((m) => m.rows.map((r) => livingEntry(m.month, r)))
