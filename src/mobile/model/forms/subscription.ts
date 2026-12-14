/** A regular payment on the phone, as the desktop's «Новий регулярний платіж» and its «Редагувати». */
import { inMonth, MONTH_NAMES } from '@/lib/format/month'
import {
  billingDayIn,
  EXPENSE_CATEGORY_LABEL,
  EXPENSE_INPUT_CATEGORIES,
  type SubscriptionPeriod
} from '@shared/domain/finance'
import { byVersion, editOf, inList } from './edit'
import { CURRENCY_OPTIONS, currencyUnit, dayOf } from './options'
import type { Draft, FieldSpec, FormContext, FormSpec } from './types'

const S = (ctx: FormContext): FormContext['snapshot']['sections'] => ctx.snapshot.sections

const PERIOD_OPTIONS = [
  { value: 'monthly', label: 'Щомісяця' },
  { value: 'yearly', label: 'Раз на рік' }
]

const isYearly = (d: Draft): boolean => d.period === 'yearly'

/**
 * Where the first payment of a new one falls, as the desktop says it: added today after this month's billing day — next
 * month; a yearly one whose day this year is gone — next year. Over 28 — the last day of a shorter month.
 */
function firstPaymentHint(now: number, d: Draft): string | undefined {
  const day = typeof d.billingDay === 'number' ? d.billingDay : null
  if (day === null) return undefined
  const today = new Date(now)
  const startedAt = dayOf(now)
  const month = Number(d.billingMonth ?? today.getMonth())
  if (!isYearly(d) && day < today.getDate())
    return 'Цей день уже минув: перший платіж буде в наступному місяці.'
  const key = `${today.getFullYear()}-${String(month + 1).padStart(2, '0')}`
  const terms = {
    period: (isYearly(d) ? 'yearly' : 'monthly') as SubscriptionPeriod,
    billingDay: day,
    billingMonth: month,
    startedAt
  }
  if (isYearly(d) && billingDayIn(terms, key) === null)
    return `Цей день уже минув: перший платіж буде ${inMonth(key)} наступного року.`
  return undefined
}

const SHORT_MONTH = (d: Draft): string | undefined =>
  typeof d.billingDay === 'number' && d.billingDay >= 29
    ? 'У коротших місяцях списання припадає на останній день місяця.'
    : undefined

function subscriptionFields(ctx: FormContext, isNew: boolean): FieldSpec[] {
  return [
    { name: 'title', label: 'Назва', kind: 'text', placeholder: 'Оренда, телефон, Claude Max…' },
    {
      name: 'amount',
      label: 'Сума',
      kind: 'number',
      unit: currencyUnit(),
      hint: 'Скільки списується зазвичай. Іншу суму вкажете, коли позначатимете «Оплачено».'
    },
    { name: 'currency', label: 'Валюта', kind: 'choice', options: CURRENCY_OPTIONS, segment: true },
    { name: 'period', label: 'Як часто', kind: 'choice', options: PERIOD_OPTIONS, segment: true },
    {
      name: 'billingDay',
      label: 'День списання',
      kind: 'day',
      hint: (d) => (isNew ? firstPaymentHint(ctx.now, d) : undefined) ?? SHORT_MONTH(d)
    },
    {
      name: 'billingMonth',
      label: 'Місяць списання',
      kind: 'choice',
      numeric: true,
      options: MONTH_NAMES.map((m, i) => ({ value: String(i), label: m })),
      show: isYearly
    },
    {
      name: 'category',
      label: 'Категорія',
      kind: 'choice',
      options: EXPENSE_INPUT_CATEGORIES.map((c) => ({ value: c, label: EXPENSE_CATEGORY_LABEL[c] }))
    },
    {
      name: 'ownExpense',
      label: 'Враховувати в моїх витратах',
      kind: 'switch',
      hint: 'Вимкніть, якщо платить клієнт: платіж лишиться в списку, але не в сумах. Діє на наступні позначки «Оплачено».'
    },
    {
      name: 'essential',
      label: 'Обов’язковий',
      kind: 'switch',
      hint: 'Оренда, комуналка, телефон. Вимкніть для того, без чого можна обійтися, — фінплани побачать його як «можна скоротити».'
    },
    ...(isNew
      ? [
          {
            name: 'url',
            label: 'Посилання',
            kind: 'text' as const,
            type: 'url' as const,
            placeholder: 'https://…',
            folded: true
          }
        ]
      : [
          {
            name: 'active',
            label: 'Активний — показувати в списку місяця',
            kind: 'switch' as const,
            hint: 'Увімкнений знову діє із сьогодні: минулі місяці не стануть неоплаченими.'
          }
        ]),
    { name: 'note', label: 'Нотатка', kind: 'area', folded: true }
  ]
}

export const subscription: FormSpec = {
  op: 'subscription.create',
  title: 'Новий регулярний платіж',
  submit: 'Додати платіж',
  subtitle: () =>
    'Щомісяця (чи раз на рік) він з’явиться в списку місяця, і його можна буде позначити «Оплачено».',
  initial: (ctx) => {
    const today = new Date(ctx.now)
    return {
      title: '',
      amount: null,
      currency: 'USD',
      period: 'monthly',
      billingDay: today.getDate(),
      billingMonth: String(today.getMonth()),
      category: 'subscription',
      ownExpense: true,
      essential: true,
      url: '',
      note: ''
    }
  },
  fields: (ctx) => subscriptionFields(ctx, true),
  // From the day it is added, never earlier: a day already gone this month is not owed.
  fixed: (ctx) => ({ startedAt: dayOf(ctx.now) })
}

type Payment = NonNullable<FormContext['snapshot']['sections']['expenses']>['regular'][number]

const paymentOf = inList((ctx: FormContext) => S(ctx).expenses?.regular)

export const subscriptionEdit = editOf<Payment>({
  op: 'subscription.update',
  title: 'Редагувати регулярний платіж',
  from: subscription,
  find: paymentOf,
  seen: (p) => byVersion({ updatedAt: p.updatedAt ?? 0 }),
  cannot: (p) =>
    p.updatedAt === undefined
      ? 'Копія з комп’ютера застаріла — оновіть Vault, щоб змінювати це з телефона.'
      : null,
  subtitle: () =>
    'Уже позначені «Оплачено» місяці лишаються як були. Посилання змінюється на комп’ютері.',
  fields: (ctx) => subscriptionFields(ctx, false)
})
