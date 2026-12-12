/**
 * Regular incomes on the phone, as the desktop's «Додати дохід › Щомісяця / Щотижня / Щодня»: the fields of the chosen
 * period only. And the marks: «Отримано» for an occurrence of a regular income, «Оплачено» for a regular payment of a
 * month — from the record of that month (regular.ts), with the sum that came or went.
 */
import { EVERY_WEEKS_OPTIONS } from '@/domains/finance/model/options'
import { INCOME_KIND_LABEL, REGULAR_PERIOD_LABEL, WEEKDAYS } from '@shared/domain/finance'
import { monthName } from '../helpers'
import {
  INCOME_PREFIX,
  occurrenceDay,
  parseKey,
  PAYMENT_PREFIX,
  scheduleText,
  waitingOf,
  type RegularIncome
} from '../regular'
import { byVersion, editOf, inList } from './edit'
import { CURRENCY_OPTIONS, currencyUnit, dayOf, optionsOf } from './options'
import type { FieldSpec, FormContext, FormSpec } from './types'

/** «Пн» … «Нд», Monday first; the value is Date.getDay(). */
const SHORT: Record<number, string> = {
  1: 'Пн',
  2: 'Вт',
  3: 'Ср',
  4: 'Чт',
  5: 'Пт',
  6: 'Сб',
  0: 'Нд'
}
const WEEKDAY_SHORT = WEEKDAYS.map((w) => ({ value: String(w.value), label: SHORT[w.value] }))

const isPeriod =
  (period: string) =>
  (d: Record<string, unknown>): boolean =>
    d.period === period

const regularFields = (): FieldSpec[] => [
  {
    name: 'period',
    label: 'Як часто',
    kind: 'choice',
    options: optionsOf(REGULAR_PERIOD_LABEL),
    segment: true
  },
  {
    name: 'title',
    label: 'Назва',
    kind: 'text',
    placeholder: 'Зарплата, аванс, стипендія…'
  },
  {
    name: 'amount',
    label: 'Сума виплати',
    kind: 'number',
    unit: currencyUnit(),
    hint: 'Скільки приходить зазвичай. Іншу суму вкажете, коли позначатимете «Отримано».'
  },
  { name: 'currency', label: 'Валюта', kind: 'choice', options: CURRENCY_OPTIONS, segment: true },
  {
    name: 'day',
    label: 'День надходження',
    kind: 'number',
    integer: true,
    hint: 'Число місяця; у коротшому місяці — його останній день.',
    show: isPeriod('month'),
    required: isPeriod('month')
  },
  {
    name: 'weekday',
    label: 'День тижня',
    kind: 'choice',
    options: WEEKDAY_SHORT,
    segment: true,
    numeric: true,
    show: isPeriod('week')
  },
  {
    name: 'everyWeeks',
    label: 'Повторювати',
    kind: 'choice',
    options: EVERY_WEEKS_OPTIONS,
    numeric: true,
    show: isPeriod('week')
  },
  { name: 'weekdaysOnly', label: 'Лише будні (пн–пт)', kind: 'switch', show: isPeriod('day') },
  {
    name: 'startedAt',
    label: 'Починаючи з',
    kind: 'date',
    nullable: true,
    hint: 'З цього дня очікуються виплати.'
  },
  {
    name: 'kind',
    label: 'Вид',
    kind: 'choice',
    options: optionsOf(INCOME_KIND_LABEL),
    folded: true
  },
  { name: 'note', label: 'Нотатка', kind: 'area', folded: true }
]

/** The first day of the month `now` falls on: a payday earlier this month is still expected (as on the computer). */
function monthStart(now: number): number {
  const d = new Date(now)
  return new Date(d.getFullYear(), d.getMonth(), 1).getTime()
}

export const regularIncome: FormSpec = {
  op: 'regular-income.create',
  title: 'Новий регулярний дохід',
  submit: 'Додати регулярний',
  subtitle: () => 'Очікується щоразу за розкладом; позначка «Отримано» додає його в доходи місяця.',
  initial: (ctx) => {
    const today = new Date(dayOf(ctx.now))
    return {
      period: 'month',
      title: '',
      amount: null,
      currency: 'UAH',
      day: today.getDate(),
      weekday: String(today.getDay()),
      everyWeeks: '1',
      weekdaysOnly: false,
      startedAt: monthStart(ctx.now),
      kind: 'salary',
      note: ''
    }
  },
  fields: regularFields
}

const S = (ctx: FormContext): FormContext['snapshot']['sections'] => ctx.snapshot.sections

const regularOf = inList((ctx: FormContext) => S(ctx).income?.regular)

export const regularIncomeEdit = editOf<RegularIncome>({
  op: 'regular-income.update',
  title: 'Редагувати регулярний дохід',
  from: regularIncome,
  find: regularOf,
  seen: byVersion,
  subtitle: () => 'Уже отримані суми лишаються в доходах як були.',
  fields: () => [
    ...regularFields(),
    { name: 'active', label: 'Активний — очікувати виплати', kind: 'switch' }
  ]
})

/* ───────── «Отримано» / «Оплачено» ───────── */

const GONE = 'Цього запису вже немає в копії з комп’ютера.'

/** The regular income and month a «Отримано» is for (the record's key, `ri-<id>@<yyyy-mm>`). */
function incomeTarget(ctx: FormContext): { r: RegularIncome; month: string } | null {
  const k = ctx.target ? parseKey(INCOME_PREFIX, ctx.target) : null
  const r = k?.month ? S(ctx).income?.regular?.find((x) => x.id === k.id) : undefined
  return r && k?.month ? { r, month: k.month } : null
}

const waiting = (ctx: FormContext): ReturnType<typeof waitingOf> => {
  const t = incomeTarget(ctx)
  return t ? waitingOf(S(ctx).income, t.r.id, t.month) : []
}

export const regularIncomeReceive: FormSpec = {
  op: 'regular-income.receive',
  title: 'Отримано',
  submit: 'Позначити отриманим',
  subtitle: (ctx) => {
    const t = incomeTarget(ctx)
    return t ? `${t.r.title} · ${scheduleText(t.r)}` : null
  },
  unavailable: (ctx) => {
    const t = incomeTarget(ctx)
    if (!t) return GONE
    return waiting(ctx).length ? null : `Усі виплати за ${monthName(t.month)} уже позначено.`
  },
  fields: () => [
    {
      name: 'key',
      label: 'За яку виплату',
      kind: 'choice',
      options: (ctx) =>
        waiting(ctx).map((o) => ({
          value: o.key,
          label: o.key.length > 7 ? occurrenceDay(o.dueAt) : monthName(o.key)
        }))
    },
    {
      name: 'amount',
      label: 'Скільки надійшло',
      kind: 'number',
      unit: currencyUnit(),
      hint: 'Піде в доходи місяця цієї виплати.'
    }
  ],
  initial: (ctx) => {
    const t = incomeTarget(ctx)
    const list = waiting(ctx)
    // The earliest payday already come, else the next one.
    const due = list.find((o) => o.dueAt <= ctx.now) ?? list[0]
    return { key: due?.key ?? null, amount: t?.r.amount ?? null, currency: t?.r.currency ?? '' }
  },
  fixed: (ctx) => {
    const t = incomeTarget(ctx)
    return t ? { id: t.r.id, currency: t.r.currency } : {}
  }
}

type Payment = NonNullable<FormContext['snapshot']['sections']['expenses']>['regular'][number]

/** The regular payment and month a «Оплачено» is for (`r-<id>@<yyyy-mm>`), with the month's row. */
function paymentTarget(ctx: FormContext): { s: Payment; month: string; paid: boolean } | null {
  const k = ctx.target ? parseKey(PAYMENT_PREFIX, ctx.target) : null
  const data = S(ctx).expenses
  const s = k?.month ? data?.regular.find((x) => x.id === k.id) : undefined
  const row = data?.regularMonths
    ?.find((m) => m.month === k?.month)
    ?.rows.find((r) => r.id === k?.id)
  return s && k?.month && row ? { s, month: k.month, paid: row.paid } : null
}

export const subscriptionPay: FormSpec = {
  op: 'subscription.pay',
  title: 'Оплачено',
  submit: 'Позначити оплаченим',
  subtitle: (ctx) => {
    const t = paymentTarget(ctx)
    return t ? `${t.s.title} · ${monthName(t.month)}` : null
  },
  unavailable: (ctx) => {
    const t = paymentTarget(ctx)
    if (!t) return GONE
    return t.paid ? `За ${monthName(t.month)} уже позначено оплаченим.` : null
  },
  fields: () => [
    {
      name: 'amount',
      label: 'Скільки сплачено',
      kind: 'number',
      unit: currencyUnit(),
      hint: 'Піде у витрати цього місяця.'
    }
  ],
  initial: (ctx) => {
    const t = paymentTarget(ctx)
    return { amount: t?.s.amount ?? null, currency: t?.s.currency ?? '' }
  },
  fixed: (ctx) => {
    const t = paymentTarget(ctx)
    return t ? { id: t.s.id, month: t.month, currency: t.s.currency } : {}
  }
}
