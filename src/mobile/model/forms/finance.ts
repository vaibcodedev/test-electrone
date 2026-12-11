/** Forms of Фінанси: income, an expense, a debt and its repayment, a plan and money put aside for it. */
import { DIRECTION_LABEL, RATE_PERIOD_LABEL } from '@/domains/finance/debts/model/labels'
import { ORDER_LABEL } from '@/domains/finance/plans/model/labels'
import { fmtMoney } from '@/lib/format/format'
import {
  DEBT_KIND_FIELDS,
  DEBT_KIND_LABEL,
  DEBT_KINDS,
  OWED_KINDS,
  type DebtKind
} from '@shared/domain/debts'
import {
  EXPENSE_CATEGORY_LABEL,
  EXPENSE_INPUT_CATEGORIES,
  INCOME_KIND_LABEL
} from '@shared/domain/finance'
import { PLAN_HORIZON, PLAN_KIND_LABEL } from '@shared/domain/plans'
import { CURRENCY_OPTIONS, currencyUnit, dayOf, monthOf, optionsOf } from './options'
import type { Draft, FieldSpec, FormContext, FormSpec } from './types'

const amountFields = (category?: FieldSpec): FieldSpec[] => [
  { name: 'title', label: 'Назва', kind: 'text' },
  { name: 'amount', label: 'Сума', kind: 'number', unit: currencyUnit() },
  { name: 'currency', label: 'Валюта', kind: 'choice', options: CURRENCY_OPTIONS, segment: true },
  ...(category ? [category] : []),
  { name: 'at', label: 'Дата', kind: 'date' },
  { name: 'note', label: 'Нотатка', kind: 'area', folded: true }
]

export const income: FormSpec = {
  op: 'income.create',
  title: 'Новий дохід',
  submit: 'Додати дохід',
  initial: (ctx) => ({
    title: '',
    amount: null,
    currency: 'UAH',
    kind: 'other',
    at: dayOf(ctx.now),
    note: ''
  }),
  fields: () => [
    ...amountFields(),
    {
      name: 'kind',
      label: 'Вид',
      kind: 'choice',
      options: optionsOf(INCOME_KIND_LABEL),
      folded: true
    }
  ]
}

export const expense: FormSpec = {
  op: 'expense.create',
  title: 'Нова витрата',
  submit: 'Додати витрату',
  initial: (ctx) => ({
    title: '',
    amount: null,
    currency: 'UAH',
    category: 'other',
    at: dayOf(ctx.now),
    note: ''
  }),
  fields: () =>
    amountFields({
      name: 'category',
      label: 'Категорія',
      kind: 'choice',
      options: EXPENSE_INPUT_CATEGORIES.map((c) => ({ value: c, label: EXPENSE_CATEGORY_LABEL[c] }))
    })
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
  fields: () => [
    { name: 'title', label: 'Хто або що', kind: 'text', placeholder: 'Банк і картка, друг…' },
    {
      name: 'direction',
      label: 'Хто кому',
      kind: 'choice',
      options: optionsOf(DIRECTION_LABEL),
      segment: true
    },
    { name: 'startBalance', label: 'Скільки зараз', kind: 'number', unit: currencyUnit() },
    { name: 'currency', label: 'Валюта', kind: 'choice', options: CURRENCY_OPTIONS, segment: true },
    { name: 'startAt', label: 'Станом на', kind: 'date' },
    {
      name: 'kind',
      label: 'Вид',
      kind: 'choice',
      options: (_ctx, d) =>
        (d.direction === 'owed' ? OWED_KINDS : DEBT_KINDS).map((k) => ({
          value: k,
          label: DEBT_KIND_LABEL[k]
        })),
      folded: true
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
      show: ofKind('minPayment'),
      folded: true
    },
    {
      name: 'minPercent',
      label: 'Мінімальний платіж, % залишку',
      kind: 'number',
      unit: () => '%',
      nullable: true,
      show: ofKind('minPercent'),
      folded: true
    },
    {
      name: 'payDay',
      label: 'День платежу',
      kind: 'number',
      integer: true,
      nullable: true,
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
      show: ofKind('graceUntil'),
      folded: true
    },
    {
      name: 'paymentsLeft',
      label: 'Платежів залишилось',
      kind: 'number',
      integer: true,
      nullable: true,
      show: ofKind('paymentsLeft'),
      folded: true
    },
    {
      name: 'monthlyFee',
      label: 'Комісія на місяць',
      kind: 'number',
      unit: currencyUnit(),
      nullable: true,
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
    { name: 'startPaid', label: 'Платіж цього місяця вже зроблено', kind: 'switch', folded: true },
    { name: 'note', label: 'Нотатка', kind: 'area', folded: true }
  ]
}

type Debt = NonNullable<FormContext['snapshot']['sections']['debts']>['items'][number]
type Plan = NonNullable<FormContext['snapshot']['sections']['plans']>['items'][number]

const debtOf = (ctx: FormContext): Debt | undefined =>
  ctx.snapshot.sections.debts?.items.find((d) => d.id === ctx.target)

const planOf = (ctx: FormContext): Plan | undefined =>
  ctx.snapshot.sections.plans?.items.find((p) => p.id === ctx.target)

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
      { name: 'amount', label: 'Сума', kind: 'number', unit: () => currency },
      { name: 'at', label: 'Дата', kind: 'date' },
      {
        name: 'overpay',
        label: 'Зарахувати більше за залишок як переплату',
        kind: 'switch',
        show: (draft) => !!d && typeof draft.amount === 'number' && draft.amount > d.balance
      },
      { name: 'note', label: 'Нотатка', kind: 'area', folded: true }
    ]
  },
  fixed: (ctx) => ({ debtId: ctx.target })
}

export const plan: FormSpec = {
  op: 'plan.create',
  title: 'Новий фінплан',
  submit: 'Додати план',
  initial: (ctx) => ({
    title: '',
    kind: 'save',
    amount: null,
    currency: 'UAH',
    cushionMonths: null,
    startMonth: monthOf(ctx.now),
    deadline: monthOf(ctx.now, 12),
    saved: null,
    debtOrder: 'deadline',
    note: ''
  }),
  subtitle: (ctx) =>
    ctx.snapshot.sections.debts
      ? null
      : 'План «Закрити борги» охоплює всі відкриті борги «Я винен»; вибрати окремі можна на комп’ютері.',
  fields: () => [
    { name: 'title', label: 'Назва', kind: 'text' },
    {
      name: 'kind',
      label: 'Що плануєте',
      kind: 'choice',
      options: optionsOf(PLAN_KIND_LABEL),
      segment: true
    },
    {
      name: 'amount',
      label: 'Сума',
      kind: 'number',
      unit: currencyUnit(),
      nullable: true,
      show: (d) => d.kind === 'save' || (d.kind === 'cushion' && d.cushionMonths === null)
    },
    {
      name: 'cushionMonths',
      label: 'Або скільки місяців витрат',
      kind: 'number',
      integer: true,
      nullable: true,
      show: (d) => d.kind === 'cushion'
    },
    {
      name: 'currency',
      label: 'Валюта',
      kind: 'choice',
      options: CURRENCY_OPTIONS,
      segment: true,
      show: (d) => d.kind !== 'payoff'
    },
    {
      name: 'deadline',
      label: 'До якого місяця (включно)',
      kind: 'month',
      min: (ctx) => monthOf(ctx.now),
      max: (ctx) => monthOf(ctx.now, PLAN_HORIZON - 1)
    },
    {
      name: 'startMonth',
      label: 'Починаю з',
      kind: 'month',
      min: (ctx) => monthOf(ctx.now),
      max: (ctx) => monthOf(ctx.now, PLAN_HORIZON - 1),
      folded: true
    },
    { name: 'saved', label: 'Уже відкладено', kind: 'number', unit: currencyUnit(), folded: true },
    {
      name: 'debtOrder',
      label: 'Спершу гасити',
      kind: 'choice',
      options: optionsOf(ORDER_LABEL),
      show: (d) => d.kind === 'payoff',
      folded: true
    },
    { name: 'note', label: 'Нотатка', kind: 'area', folded: true }
  ]
}

export const planContribute: FormSpec = {
  op: 'plan.contribute',
  title: 'Відкласти на план',
  submit: 'Відкласти',
  initial: (ctx) => ({
    amount: null,
    currency: planOf(ctx)?.currency ?? 'UAH',
    at: dayOf(ctx.now),
    note: ''
  }),
  subtitle: (ctx) => {
    const p = planOf(ctx)
    return p
      ? `${p.title} · відкладено ${fmtMoney(p.saved, p.currency)} з ${fmtMoney(p.target, p.currency)}`
      : null
  },
  unavailable: (ctx) => {
    const p = planOf(ctx)
    if (!p) return 'Цього плану вже немає в копії з комп’ютера.'
    return p.kind === 'payoff' ? 'План «Закрити борги» поповнюється погашеннями в Боргах.' : null
  },
  fields: () => [
    { name: 'amount', label: 'Сума', kind: 'number', unit: currencyUnit() },
    { name: 'currency', label: 'Валюта', kind: 'choice', options: CURRENCY_OPTIONS, segment: true },
    { name: 'at', label: 'Дата', kind: 'date' },
    { name: 'note', label: 'Нотатка', kind: 'area', folded: true }
  ],
  fixed: (ctx) => ({ planId: ctx.target })
}
