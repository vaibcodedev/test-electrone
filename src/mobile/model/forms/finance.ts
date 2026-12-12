/** Forms of Фінанси: income, an expense, a finance plan and money put aside for it (debts — debts.ts). */
import { ORDER_LABEL } from '@/domains/finance/plans/model/labels'
import { fmtMoney } from '@/lib/format/format'
import {
  EXPENSE_CATEGORY_LABEL,
  EXPENSE_INPUT_CATEGORIES,
  INCOME_KIND_LABEL
} from '@shared/domain/finance'
import { PLAN_HORIZON, PLAN_KIND_LABEL } from '@shared/domain/plans'
import { CURRENCY_OPTIONS, currencyUnit, dayOf, monthOf, optionsOf } from './options'
import type { FieldSpec, FormContext, FormSpec } from './types'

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

type Plan = NonNullable<FormContext['snapshot']['sections']['plans']>['items'][number]

const planOf = (ctx: FormContext): Plan | undefined =>
  ctx.snapshot.sections.plans?.items.find((p) => p.id === ctx.target)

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
      show: (d) => d.kind === 'save' || (d.kind === 'cushion' && d.cushionMonths === null),
      // Vault needs a target: a sum, or (a cushion) a number of months.
      required: () => true
    },
    {
      name: 'cushionMonths',
      label: 'Або скільки місяців витрат',
      kind: 'number',
      integer: true,
      nullable: true,
      show: (d) => d.kind === 'cushion',
      required: (d) => d.amount === null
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
      label: 'Починаючи з',
      kind: 'month',
      min: (ctx) => monthOf(ctx.now),
      max: (ctx) => monthOf(ctx.now, PLAN_HORIZON - 1),
      folded: true
    },
    { name: 'saved', label: 'Уже відкладено', kind: 'number', unit: currencyUnit(), folded: true },
    {
      name: 'debtOrder',
      label: 'Спершу погашати борги',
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
