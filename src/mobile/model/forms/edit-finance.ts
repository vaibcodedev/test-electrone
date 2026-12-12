/** «Редагувати» in Фінанси: income, a one-off expense, a debt's terms, a plan's question. */
import { DEBT_KIND_LABEL, DEBT_KINDS, OWED_KINDS } from '@shared/domain/debts'
import { debt } from './debts'
import { byVersion, editOf, inList } from './edit'
import { expense, income, plan } from './finance'
import { monthOf } from './options'
import type { FieldSpec, FormContext } from './types'

const S = (ctx: FormContext): FormContext['snapshot']['sections'] => ctx.snapshot.sections

const OLD_COPY = 'Копія з комп’ютера застаріла — оновіть Vault, щоб змінювати це з телефона.'

/** What the phone saw of a money record: Vault compares it with what it has now. */
const shown = <K extends string>(
  r: { title: string; amount: number; currency: string; at: number; note: string } & Record<
    K,
    string
  >,
  key: K
): Record<string, unknown> => ({
  base: {
    title: r.title,
    amount: r.amount,
    currency: r.currency,
    [key]: r[key],
    at: r.at,
    note: r.note
  }
})

const incomeOf = inList((ctx: FormContext) => S(ctx).income?.other)

export const incomeEdit = editOf({
  op: 'income.update',
  title: 'Редагувати дохід',
  from: income,
  find: incomeOf,
  seen: (r) => shown(r, 'kind')
})

const expenseOf = inList((ctx: FormContext) => S(ctx).expenses?.items)

export const expenseEdit = editOf({
  op: 'expense.update',
  title: 'Редагувати витрату',
  from: expense,
  find: expenseOf,
  seen: (r) => shown(r, 'category'),
  cannot: (e) =>
    e.debt
      ? 'Відсотки й комісії за боргами змінюються в Боргах на комп’ютері.'
      : e.regular
        ? 'Оплату регулярного платежу змінюють на комп’ютері.'
        : null
})

type Debt = NonNullable<FormContext['snapshot']['sections']['debts']>['items'][number]

const debtOf = inList((ctx: FormContext) => S(ctx).debts?.items)

/** Who owes whom, the currency and «Станом на» stay (with history they don't change on the computer either). */
const KEPT = new Set(['direction', 'currency', 'startAt', 'startPaid'])

export const debtEdit = editOf<Debt>({
  op: 'debt.update',
  title: 'Редагувати борг',
  from: debt,
  find: debtOf,
  seen: byVersion,
  cannot: (d) => (d.feeStopsEarly === undefined ? OLD_COPY : null),
  subtitle: (ctx) => {
    const d = debtOf(ctx)
    return d
      ? 'Хто кому, валюту й дату «Станом на» змінюють на комп’ютері — там видно історію.'
      : null
  },
  fields: (ctx) =>
    debt
      .fields(ctx)
      .filter((f) => !KEPT.has(f.name))
      .map((f): FieldSpec => {
        if (f.name === 'startBalance')
          return {
            ...f,
            label: 'Залишок на початку',
            hint: 'Скільки було на дату «Станом на»; погашення після неї Vault віднімає сам.'
          }
        if (f.name === 'kind' && f.kind === 'choice')
          return {
            ...f,
            options: (c) =>
              (debtOf(c)?.direction === 'owed' ? OWED_KINDS : DEBT_KINDS).map((k) => ({
                value: k,
                label: DEBT_KIND_LABEL[k]
              }))
          }
        return f
      }),
  values: (d) => ({ direction: d.direction, currency: d.currency })
})

type Plan = NonNullable<FormContext['snapshot']['sections']['plans']>['items'][number]

const planOf = inList((ctx: FormContext) => S(ctx).plans?.items)

/** The earlier of the plan's month and now: a plan that started long ago keeps its first month. */
const fromMonth =
  (pick: (p: Plan) => string | undefined) =>
  (ctx: FormContext): string => {
    const own = planOf(ctx)
    const month = own ? pick(own) : undefined
    const now = monthOf(ctx.now)
    return month && month < now ? month : now
  }

const KIND_KEPT = new Set(['kind', 'saved'])

export const planEdit = editOf<Plan>({
  op: 'plan.update',
  title: 'Редагувати фінплан',
  from: plan,
  find: planOf,
  seen: byVersion,
  cannot: (p) => (p.own ? null : OLD_COPY),
  subtitle: () =>
    'Вид плану, «Уже відкладено» й борги плану змінюються на комп’ютері — там видно, що вже відкладено й сплачено.',
  fields: (ctx) =>
    plan
      .fields(ctx)
      .filter((f) => !KIND_KEPT.has(f.name))
      .map((f): FieldSpec => {
        if (f.kind !== 'month') return f
        return f.name === 'startMonth'
          ? { ...f, min: fromMonth((p) => p.own?.startMonth) }
          : { ...f, min: fromMonth((p) => p.deadline) }
      }),
  values: (p) => ({
    kind: p.kind,
    amount: p.own?.amount ?? null,
    cushionMonths: p.own?.cushionMonths ?? null,
    currency: p.own?.currency ?? p.currency,
    startMonth: p.own?.startMonth ?? p.start,
    debtOrder: p.own?.debtOrder ?? 'deadline'
  })
})
