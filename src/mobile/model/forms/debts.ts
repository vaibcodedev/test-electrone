/** Forms of Борги: a new debt and a repayment of one. */
import { DIRECTION_LABEL, KIND_HINT, RATE_PERIOD_LABEL } from '@/domains/finance/debts/model/labels'
import { fmtMoney } from '@/lib/format/format'
import {
  DEBT_KIND_FIELDS,
  DEBT_KIND_LABEL,
  DEBT_KINDS,
  OWED_KINDS,
  type DebtKind
} from '@shared/domain/debts'
import { CURRENCY_OPTIONS, currencyUnit, dayOf, optionsOf } from './options'
import type { Draft, FormContext, FormSpec } from './types'

/** What the monthly payment of each kind is. */
const PAYMENT_HINT: Record<DebtKind, string> = {
  plain: 'Скільки віддаватимете щомісяця — не обов’язково.',
  card: 'Мінімальний платіж за карткою.',
  installment: 'Щомісячний платіж разом із комісією.',
  other: 'Мінімальний платіж на місяць.'
}

/** A field of the debt's kind (DEBT_KIND_FIELDS): hidden for other kinds — and then not sent. */
const ofKind = (field: string) => (d: Draft) =>
  (DEBT_KIND_FIELDS[d.kind as DebtKind] as readonly string[] | undefined)?.includes(field) ?? false

export const debt: FormSpec = {
  op: 'debt.create',
  title: 'Новий борг',
  submit: 'Додати борг',
  initial: (ctx) => ({
    title: '',
    direction: 'owe',
    kind: 'plain',
    startBalance: null,
    currency: 'UAH',
    startAt: dayOf(ctx.now),
    dueAt: null,
    minPayment: null,
    minPercent: null,
    payDay: null,
    rate: null,
    ratePeriod: 'year',
    graceUntil: null,
    paymentsLeft: null,
    monthlyFee: null,
    feeStopsEarly: false,
    startPaid: false,
    note: ''
  }),
  derive: (changed, d) =>
    changed === 'direction' &&
    d.direction === 'owed' &&
    !(OWED_KINDS as readonly string[]).includes(String(d.kind))
      ? { ...d, kind: 'plain' }
      : d,
  // Who owes whom first: the name, the kind and the terms below depend on it.
  fields: () => [
    {
      name: 'direction',
      label: 'Хто кому',
      kind: 'choice',
      options: optionsOf(DIRECTION_LABEL),
      segment: true
    },
    { name: 'title', label: 'Кому / від кого', kind: 'text', placeholder: 'Банк і картка, друг…' },
    {
      name: 'kind',
      label: 'Вид',
      kind: 'choice',
      options: (_ctx, d) =>
        (d.direction === 'owed' ? OWED_KINDS : DEBT_KINDS).map((k) => ({
          value: k,
          label: DEBT_KIND_LABEL[k]
        })),
      hint: (d) => KIND_HINT[d.kind as DebtKind]
    },
    {
      name: 'startBalance',
      label: 'Поточний залишок',
      kind: 'number',
      unit: currencyUnit(),
      hint: 'Скільки винні зараз — без минулих платежів.'
    },
    { name: 'currency', label: 'Валюта', kind: 'choice', options: CURRENCY_OPTIONS, segment: true },
    {
      name: 'startAt',
      label: 'Станом на',
      kind: 'date',
      hint: 'День, на який правильний залишок. Погашення до нього не додаються.'
    },
    {
      name: 'dueAt',
      label: 'Повернути до',
      kind: 'date',
      nullable: true,
      show: ofKind('dueAt'),
      folded: true
    },
    {
      name: 'minPayment',
      label: 'Платіж на місяць',
      kind: 'number',
      unit: currencyUnit(),
      nullable: true,
      hint: (d) => PAYMENT_HINT[d.kind as DebtKind],
      show: ofKind('minPayment'),
      folded: true
    },
    {
      name: 'minPercent',
      label: 'Мінімальний платіж, % залишку',
      kind: 'number',
      unit: () => '%',
      nullable: true,
      hint: 'Якщо банк рахує мінімум як % боргу: береться більше з двох.',
      show: ofKind('minPercent'),
      folded: true
    },
    {
      name: 'payDay',
      label: 'День платежу',
      kind: 'number',
      integer: true,
      nullable: true,
      hint: 'Число місяця, до якого треба заплатити.',
      show: ofKind('payDay'),
      folded: true
    },
    {
      name: 'rate',
      label: 'Ставка, %',
      kind: 'number',
      unit: () => '%',
      nullable: true,
      show: ofKind('rate'),
      folded: true
    },
    {
      name: 'ratePeriod',
      label: 'Ставка за',
      kind: 'choice',
      options: optionsOf(RATE_PERIOD_LABEL),
      segment: true,
      show: ofKind('ratePeriod'),
      folded: true
    },
    {
      name: 'graceUntil',
      label: 'Пільговий період до',
      kind: 'date',
      nullable: true,
      hint: 'Погасите весь борг до цього дня — без відсотків.',
      show: ofKind('graceUntil'),
      folded: true
    },
    {
      name: 'paymentsLeft',
      label: 'Залишилось платежів',
      kind: 'number',
      integer: true,
      nullable: true,
      hint: 'На дату «Станом на».',
      show: ofKind('paymentsLeft'),
      folded: true
    },
    {
      name: 'monthlyFee',
      label: 'Комісія на місяць',
      kind: 'number',
      unit: currencyUnit(),
      nullable: true,
      hint: 'Частина щомісячного платежу; у витрати місяця йде лише вона.',
      show: ofKind('monthlyFee'),
      folded: true
    },
    {
      name: 'feeStopsEarly',
      label: 'Дострокове погашення зупиняє комісію',
      kind: 'switch',
      show: ofKind('feeStopsEarly'),
      folded: true
    },
    {
      name: 'startPaid',
      label: 'Платіж цього місяця вже зроблено',
      kind: 'switch',
      hint: 'Залишок уже без нього — нагадування про платіж цього місяця не буде.',
      show: (d) => d.direction !== 'owed',
      folded: true
    },
    { name: 'note', label: 'Нотатка', kind: 'area', folded: true }
  ]
}

type Debt = NonNullable<FormContext['snapshot']['sections']['debts']>['items'][number]

const debtOf = (ctx: FormContext): Debt | undefined =>
  ctx.snapshot.sections.debts?.items.find((d) => d.id === ctx.target)

export const debtRepay: FormSpec = {
  op: 'debt.repay',
  title: 'Погашення боргу',
  submit: 'Додати погашення',
  initial: (ctx) => ({ amount: null, at: dayOf(ctx.now), note: '', overpay: false }),
  subtitle: (ctx) => {
    const d = debtOf(ctx)
    return d ? `${d.title} · залишок ${fmtMoney(d.balance, d.currency)}` : null
  },
  unavailable: (ctx) => {
    const d = debtOf(ctx)
    if (!d) return 'Цього боргу вже немає в копії з комп’ютера.'
    return d.status === 'closed' ? 'Борг закрито — погашати нічого.' : null
  },
  fields: (ctx) => {
    const d = debtOf(ctx)
    const currency = d?.currency ?? ''
    return [
      {
        name: 'amount',
        label: d?.direction === 'owed' ? 'Скільки повернули' : 'Сума платежу',
        kind: 'number',
        unit: () => currency
      },
      {
        name: 'at',
        label: 'Дата',
        kind: 'date',
        hint: 'Не пізніше сьогодні й не раніше дати «Станом на» боргу.'
      },
      {
        name: 'overpay',
        label: 'Зарахувати більше за залишок як переплату',
        kind: 'switch',
        hint: 'Без цього Vault не прийме суму, більшу за залишок.',
        show: (draft) => !!d && typeof draft.amount === 'number' && draft.amount > d.balance
      },
      { name: 'note', label: 'Нотатка', kind: 'area', folded: true }
    ]
  },
  fixed: (ctx) => ({ debtId: ctx.target })
}
