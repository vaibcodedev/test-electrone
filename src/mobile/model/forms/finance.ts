/** Forms of Фінанси: income, an expense, a finance plan and money put aside for it (debts — debts.ts). */
import { KIND_HINT as PLAN_KIND_HINT, ORDER_LABEL } from '@/domains/finance/plans/model/labels'
import { fmtMoney } from '@/lib/format/format'
import {
  EXPENSE_CATEGORY_LABEL,
  EXPENSE_INPUT_CATEGORIES,
  INCOME_KIND_LABEL
} from '@shared/domain/finance'
import { PLAN_HORIZON, PLAN_KIND_LABEL, type PlanKind } from '@shared/domain/plans'
import { CURRENCY_OPTIONS, currencyUnit, dayOf, monthOf, optionsOf } from './options'
import type { FieldSpec, FormContext, FormSpec } from './types'

const amountFields = (title: FieldSpec, category?: FieldSpec): FieldSpec[] => [
  title,
  { name: 'amount', label: 'Сума', kind: 'number', unit: currencyUnit() },
  { name: 'currency', label: 'Валюта', kind: 'choice', options: CURRENCY_OPTIONS, segment: true },
  ...(category ? [category] : []),
  { name: 'at', label: 'Дата', kind: 'date', hint: 'Сума піде в підсумки місяця цієї дати.' },
  { name: 'note', label: 'Нотатка', kind: 'area', folded: true }
]

export const income: FormSpec = {
  op: 'income.create',
  title: 'Новий дохід',
  submit: 'Додати дохід',
  subtitle: () =>
    'Разовий дохід. Зарплату чи інший дохід за розкладом додайте як «Регулярний дохід» — його позначають «Отримано».',
  initial: (ctx) => ({
    title: '',
    amount: null,
    currency: 'UAH',
    kind: 'other',
    at: dayOf(ctx.now),
    note: ''
  }),
  fields: () => [
    ...amountFields({
      name: 'title',
      label: 'Назва',
      kind: 'text',
      placeholder: 'Продаж велосипеда, подарунок…'
    }),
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
  subtitle: () =>
    'Разова витрата. Регулярний платіж (підписку, зв’язок) позначайте «Оплачено» в його картці.',
  initial: (ctx) => ({
    title: '',
    amount: null,
    currency: 'UAH',
    category: 'other',
    at: dayOf(ctx.now),
    note: ''
  }),
  fields: () =>
    amountFields(
      { name: 'title', label: 'На що', kind: 'text', placeholder: 'Навушники, курс, домен…' },
      {
        name: 'category',
        label: 'Категорія',
        kind: 'choice',
        options: EXPENSE_INPUT_CATEGORIES.map((c) => ({
          value: c,
          label: EXPENSE_CATEGORY_LABEL[c]
        }))
      }
    )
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
    {
      name: 'title',
      label: 'Назва',
      kind: 'text',
      placeholder: 'Машина, відпустка, закрити кредитки…'
    },
    {
      name: 'kind',
      label: 'Що плануєте',
      kind: 'choice',
      options: optionsOf(PLAN_KIND_LABEL),
      segment: true,
      hint: (d) => PLAN_KIND_HINT[d.kind as PlanKind]
    },
    {
      name: 'amount',
      label: 'Скільки потрібно зібрати',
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
      hint: 'Подушка на стільки місяців обов’язкових витрат — суму порахує Vault.',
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
      hint: 'Перший місяць, з якого план відкладає гроші.',
      min: (ctx) => monthOf(ctx.now),
      max: (ctx) => monthOf(ctx.now, PLAN_HORIZON - 1),
      folded: true
    },
    {
      name: 'saved',
      label: 'Уже відкладено',
      kind: 'number',
      unit: currencyUnit(),
      hint: (d) =>
        d.kind === 'payoff'
          ? 'Гроші, які вже є саме на ці борги: підуть у них у перший місяць плану.'
          : 'Скільки вже є саме на цю ціль. Далі — «Відкласти» в картці плану.',
      folded: true
    },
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
  fields: (ctx) => [
    {
      name: 'amount',
      label: 'Скільки відкладаєте',
      kind: 'number',
      unit: currencyUnit(),
      hint: 'Це не витрата: план лише рахує ці гроші своїми.'
    },
    {
      name: 'currency',
      label: 'Валюта',
      kind: 'choice',
      options: CURRENCY_OPTIONS,
      segment: true,
      hint: (d) => {
        const p = planOf(ctx)
        return p && d.currency !== p.currency
          ? `План у ${p.currency}: інша валюта рахується за курсом.`
          : undefined
      }
    },
    { name: 'at', label: 'Дата', kind: 'date', hint: 'Коли відклали — не пізніше сьогодні.' },
    { name: 'note', label: 'Нотатка', kind: 'area', folded: true }
  ],
  fixed: (ctx) => ({ planId: ctx.target })
}
