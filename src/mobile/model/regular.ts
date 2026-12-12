/**
 * Regular incomes and regular payments of a month, as Vault's pages show them: each with its occurrences of the month
 * and whether it was received / paid. A record of a month is addressed by `<prefix><id>@<yyyy-mm>` (the template alone
 * by `<prefix><id>`), so «Отримано» / «Оплачено» from the record knows which month it is for.
 */
import { fmtDate } from '@/lib/format/format'
import {
  INCOME_KIND_LABEL,
  monthlyAverage,
  scheduleLabel,
  WEEKDAYS,
  type RegularPeriod
} from '@shared/domain/finance'
import type { SectionData } from '@shared/domain/phone'
import { day, entry, facts, labelOf, monthName, prose, sum } from './helpers'
import type { Entry, Fact, Mark } from './types'

type Income = SectionData<'income'>
export type RegularIncome = NonNullable<Income['regular']>[number]
export type Occurrence = NonNullable<RegularIncome['occurrences']>[number]
type Expenses = SectionData<'expenses'>
export type RegularPayment = Expenses['regular'][number]

/** Card keys: a regular income (`ri-`) and a regular payment (`r-`), of a month after «@». */
export const INCOME_PREFIX = 'ri-'
export const PAYMENT_PREFIX = 'r-'

export const monthKey = (prefix: string, id: string, month?: string): string =>
  `${prefix}${id}${month ? `@${month}` : ''}`

/** The record and the month a card's key names; null — not one of `prefix`. */
export function parseKey(prefix: string, key: string): { id: string; month: string | null } | null {
  if (!key.startsWith(prefix)) return null
  const [id, month] = key.slice(prefix.length).split('@')
  return id ? { id, month: month ?? null } : null
}

/* ───────── Регулярні доходи ───────── */

const weekdayName = (n: number): string =>
  (WEEKDAYS.find((w) => w.value === n)?.label ?? '').toLocaleLowerCase('uk')

/** «Щомісяця, 5-го», «Раз на 2 тижні, пʼятниця», «По буднях». */
export function scheduleText(r: RegularIncome): string {
  const s = {
    period: r.period as RegularPeriod,
    everyWeeks: r.everyWeeks,
    weekdaysOnly: r.weekdaysOnly
  }
  const base = scheduleLabel(s)
  const head = base.charAt(0).toLocaleUpperCase('uk') + base.slice(1)
  if (r.period === 'month') return `${head}, ${r.day}-го`
  if (r.period === 'week') return `${head}, ${weekdayName(r.weekday)}`
  return head
}

/** «пн, 7 грудня». */
export const occurrenceDay = (dueAt: number): string => `${fmtDate(dueAt, 'EEEEEE')}, ${day(dueAt)}`

/** The regular incomes of `month` with their occurrences, as Vault's month list has them; none in an older copy. */
export function incomesIn(data: Income, month: string): RegularIncome[] {
  const rows = data.regularMonths?.find((m) => m.month === month)?.rows ?? []
  return (data.regular ?? []).flatMap((r) => {
    const occurrences = rows
      .filter((o) => o.id === r.id)
      .map(({ key, dueAt, received, amount, currency }) => ({
        key,
        dueAt,
        received,
        amount,
        currency
      }))
    return occurrences.length ? [{ ...r, occurrences }] : []
  })
}

/** Switched off and expecting nothing in the month: only to be found and changed. */
export const incomesOff = (data: Income, month: string): RegularIncome[] => {
  const shown = new Set(incomesIn(data, month).map((r) => r.id))
  return (data.regular ?? []).filter((r) => !r.active && !shown.has(r.id))
}

const kindMark = (kind: string): Mark => ({
  text: labelOf(INCOME_KIND_LABEL, kind),
  tone: 'outline'
})

const offMark: Mark = { text: 'Вимкнено', tone: 'soft' }

/** What was received for an occurrence, in the received record's currency. */
const receivedSum = (o: Occurrence, r: RegularIncome): string =>
  sum(o.amount ?? r.amount, o.currency ?? r.currency)

/** The template: when it comes and how much (where «Редагувати» starts). */
export function regularIncomeEntry(r: RegularIncome): Entry {
  const average =
    r.period === 'month'
      ? ''
      : sum(
          monthlyAverage(
            {
              period: r.period as RegularPeriod,
              day: r.day,
              weekday: r.weekday,
              everyWeeks: r.everyWeeks,
              weekdaysOnly: r.weekdaysOnly,
              startedAt: r.startedAt,
              // The average counts the period only.
              createdAt: 0
            },
            r.amount
          ),
          r.currency
        )
  return entry({
    key: monthKey(INCOME_PREFIX, r.id),
    title: r.title,
    hint: scheduleText(r),
    aside: sum(r.amount, r.currency),
    marks: [kindMark(r.kind), ...(r.active ? [] : [offMark])],
    blocks: [
      {
        type: 'hero',
        label: 'Сума виплати',
        value: sum(r.amount, r.currency),
        aside: scheduleText(r)
      },
      ...facts([
        { label: 'Вид', value: labelOf(INCOME_KIND_LABEL, r.kind) },
        { label: 'Очікується з', value: r.startedAt === null ? '' : day(r.startedAt) },
        { label: 'У середньому за місяць', value: average },
        { label: 'Стан', value: r.active ? '' : 'Вимкнено — не очікується', tone: 'soft' }
      ]),
      ...prose(r.note, 'Нотатка')
    ]
  })
}

/** One regular income in a month: its occurrences, each received or not. */
export function regularIncomeMonthEntry(r: RegularIncome, month: string): Entry {
  const list = r.occurrences ?? []
  const done = list.filter((o) => o.received).length
  const expected = sum(r.amount * list.length, r.currency)
  const rows: Fact[] = list.map((o) => ({
    label: occurrenceDay(o.dueAt),
    value: o.received ? `Отримано ${receivedSum(o, r)}` : 'Очікується',
    tone: o.received ? 'success' : 'outline'
  }))
  const got = list.filter((o) => o.received)
  return entry({
    key: monthKey(INCOME_PREFIX, r.id, month),
    title: r.title,
    hint:
      list.length === 1
        ? `${scheduleText(r)} · ${list[0].received ? 'отримано' : 'очікується'} ${day(list[0].dueAt)}`
        : `${scheduleText(r)} · отримано ${done} з ${list.length}`,
    aside: expected,
    marks: [
      ...(done === list.length && list.length
        ? [{ text: 'Отримано', tone: 'success' as const }]
        : []),
      kindMark(r.kind),
      ...(r.active ? [] : [offMark])
    ],
    progress:
      list.length > 1
        ? {
            done,
            total: list.length,
            label: `Отримано ${done} з ${list.length}`,
            states: list.map((o) => o.received)
          }
        : undefined,
    blocks: [
      {
        type: 'hero',
        label: `Очікується за ${monthName(month)}`,
        value: expected,
        aside: scheduleText(r),
        caption: got.length
          ? `Отримано: ${got.map((o) => receivedSum(o, r)).join(', ')}`
          : `${sum(r.amount, r.currency)} за виплату`
      },
      { type: 'facts', label: 'Виплати', rows },
      ...prose(r.note, 'Нотатка')
    ]
  })
}

/** The occurrences of a month entry not received yet (the choice of «Отримано»). */
export function waitingOf(data: Income | undefined, id: string, month: string): Occurrence[] {
  if (!data) return []
  const r = incomesIn(data, month).find((x) => x.id === id)
  return (r?.occurrences ?? []).filter((o) => !o.received)
}

/* ───────── Регулярні платежі ───────── */

/**
 * «Регулярні платежі на <місяць>» as Vault's page has them (with what was paid), in its order. A snapshot of an older
 * Vault has no month rows: due this month are then the active monthly ones and the yearly ones billed in it.
 */
export function paymentsIn(data: Expenses, month: string): RegularPayment[] {
  const rows = data.regularMonths?.find((m) => m.month === month)?.rows
  if (!rows) {
    const number = Number(month.slice(5))
    return data.regular.filter(
      (s) => s.active && (s.period !== 'yearly' || s.billingMonth === number)
    )
  }
  const byId = new Map(data.regular.map((s) => [s.id, s]))
  return rows.flatMap((r) => {
    const s = byId.get(r.id)
    return s ? [{ ...s, dueAt: r.dueAt, paid: r.paid, paidAmount: r.paidAmount }] : []
  })
}

/**
 * The payments not in `month`'s list (another month's yearly ones, switched off, starting later): only to be found and
 * changed. None in an older copy — it has no month rows to tell them apart.
 */
export function paymentsOff(data: Expenses, month: string): RegularPayment[] {
  if (!data.regularMonths) return []
  const shown = new Set(paymentsIn(data, month).map((s) => s.id))
  return data.regular.filter((s) => !shown.has(s.id)).map((s) => ({ ...s, offMonth: true }))
}

/** A payment of a month not paid yet, as the copy has it; undefined — paid, or not due then. */
export function unpaidOf(
  data: Expenses | undefined,
  id: string,
  month: string
): RegularPayment | undefined {
  if (!data?.regularMonths) return undefined
  const s = paymentsIn(data, month).find((x) => x.id === id)
  return s && !s.paid ? s : undefined
}
