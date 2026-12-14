/**
 * More forms of Фінанси, as the desktop's dialogs: a withdrawal from a platform, and the debt history entries besides
 * «Погашення» («Ще позичив», «Нараховано відсотки»). A regular payment — subscription.ts.
 */
import { entryDescription, entryTitle } from '@/domains/finance/debts/model/labels'
import { fmtMoney } from '@/lib/format/format'
import type { DebtDirection } from '@shared/domain/debts'
import { DEBT_ENTRY_PHONE_KINDS } from '@shared/domain/phone'
import { pairRate } from '@shared/domain/exchange-rates'
import { BALANCE_PREFIX } from '../money'
import { CURRENCY_OPTIONS, currencyUnit, dayOf } from './options'
import type { Draft, FormContext, FormSpec } from './types'

const S = (ctx: FormContext): FormContext['snapshot']['sections'] => ctx.snapshot.sections

/* ───────── Виплата з платформи ───────── */

type Withdrawal = NonNullable<
  NonNullable<FormContext['snapshot']['sections']['income']>['withdrawals']
>[number]

const platformsOf = (
  ctx: FormContext
): NonNullable<NonNullable<FormContext['snapshot']['sections']['income']>['platforms']> =>
  S(ctx).income?.platforms ?? []

/**
 * The last real rate of the pair (1 between two currencies is the old default, not a rate); none — the bank's latest
 * one Vault sent (as the desktop's form).
 */
function lastRate(ctx: FormContext, from: unknown, to: unknown): number | null {
  if (typeof from !== 'string' || typeof to !== 'string' || from === to) return null
  const list: Withdrawal[] = S(ctx).income?.withdrawals ?? []
  const w = list.find(
    (x) => x.currency === from && x.receivedCurrency === to && x.rate > 0 && x.rate !== 1
  )
  return w?.rate ?? pairRate(S(ctx).income?.rates ?? [], from, to)
}

const num = (v: unknown): number => (typeof v === 'number' ? v : 0)

/** «Надійде ≈ …» while «Фактично надійшло» is empty: (amount − fee) × rate, as Vault counts it. */
function estimate(d: Draft): string | undefined {
  const same = d.currency === d.receivedCurrency
  const rate = same ? 1 : num(d.rate)
  if (!(num(d.amount) > 0) || !(rate > 0))
    return 'Порожнє — Vault порахує: сума мінус комісія, за курсом.'
  const sum = Math.max(0, Math.round((num(d.amount) - num(d.fee)) * rate * 100) / 100)
  return `Порожнє — надійде ≈ ${fmtMoney(sum, String(d.receivedCurrency))}.`
}

export const withdrawal: FormSpec = {
  op: 'withdrawal.create',
  title: 'Нова виплата',
  submit: 'Додати виплату',
  subtitle: () =>
    'Скільки виведено з платформи, скільки пішло на комісію і скільки реально надійшло.',
  initial: (ctx) => {
    const list = platformsOf(ctx)
    const target = ctx.target?.startsWith(BALANCE_PREFIX)
      ? list.find((p) => `${BALANCE_PREFIX}${p.platformId}` === ctx.target)
      : undefined
    // As the desktop: the platform holding the most money, its currency.
    const richest = [...list].filter((p) => p.balance > 0).sort((a, b) => b.balance - a.balance)[0]
    const from = target ?? richest
    const currency = from?.currency ?? 'USD'
    return {
      platformId: from?.platformId ?? null,
      amount: null,
      currency,
      fee: null,
      receivedCurrency: 'UAH',
      rate: lastRate(ctx, currency, 'UAH'),
      received: null,
      at: dayOf(ctx.now),
      method: '',
      note: ''
    }
  },
  derive: (changed, d, ctx) => {
    let out = d
    if (changed === 'platformId') {
      const p = platformsOf(ctx).find((x) => x.platformId === d.platformId)
      if (p) out = { ...out, currency: p.currency }
    }
    if (changed === 'platformId' || changed === 'currency' || changed === 'receivedCurrency')
      out = { ...out, rate: lastRate(ctx, out.currency, out.receivedCurrency) ?? out.rate }
    return out
  },
  fields: (ctx) => [
    {
      name: 'platformId',
      label: 'Звідки',
      kind: 'choice',
      none: 'Інше',
      nullable: true,
      options: platformsOf(ctx).map((p) => ({ value: p.platformId, label: p.name }))
    },
    { name: 'amount', label: 'Сума виплати', kind: 'number', unit: currencyUnit() },
    {
      name: 'currency',
      label: 'Валюта виплати',
      kind: 'choice',
      options: CURRENCY_OPTIONS,
      segment: true
    },
    {
      name: 'fee',
      label: 'Комісія за виплату',
      kind: 'number',
      unit: currencyUnit(),
      hint: 'У валюті виплати; піде у витрати місяця.'
    },
    {
      name: 'receivedCurrency',
      label: 'Валюта зарахування',
      kind: 'choice',
      options: CURRENCY_OPTIONS,
      segment: true
    },
    {
      name: 'rate',
      label: 'Курс обміну',
      kind: 'number',
      unit: currencyUnit('receivedCurrency'),
      hint: (d) =>
        `Скільки ${String(d.receivedCurrency)} за 1 ${String(d.currency)}${d.rate === 1 ? ' — 1:1, перевірте' : ''}.`,
      show: (d) => d.currency !== d.receivedCurrency,
      required: () => true
    },
    {
      name: 'received',
      label: 'Фактично надійшло',
      kind: 'number',
      unit: currencyUnit('receivedCurrency'),
      nullable: true,
      hint: (d) => (d.received === null ? estimate(d) : undefined)
    },
    { name: 'at', label: 'Дата', kind: 'date', hint: 'Комісія піде в підсумки місяця цієї дати.' },
    {
      name: 'method',
      label: 'Спосіб',
      kind: 'text',
      placeholder: 'Payoneer, картка, Wise…',
      folded: true
    },
    { name: 'note', label: 'Нотатка', kind: 'area', folded: true }
  ]
}

/* ───────── Ще позичив / Нараховано відсотки ───────── */

type Debt = NonNullable<FormContext['snapshot']['sections']['debts']>['items'][number]

const debtOf = (ctx: FormContext): Debt | undefined =>
  S(ctx).debts?.items.find((d) => d.id === ctx.target)

const directionOf = (d: Debt | undefined): DebtDirection =>
  d?.direction === 'owed' ? 'owed' : 'owe'

export const debtEntry: FormSpec = {
  op: 'debt.entry',
  title: 'Додати до боргу',
  submit: 'Додати',
  initial: (ctx) => ({ kind: 'borrow', amount: null, at: dayOf(ctx.now), note: '' }),
  subtitle: (ctx) => {
    const d = debtOf(ctx)
    return d ? `${d.title} · залишок ${fmtMoney(d.balance, d.currency)}` : null
  },
  unavailable: (ctx) => (debtOf(ctx) ? null : 'Цього боргу вже немає в копії з комп’ютера.'),
  fields: (ctx) => {
    const d = debtOf(ctx)
    const direction = directionOf(d)
    return [
      {
        name: 'kind',
        label: 'Що сталося',
        kind: 'choice',
        segment: true,
        options: DEBT_ENTRY_PHONE_KINDS.map((k) => ({ value: k, label: entryTitle(k, direction) })),
        hint: (draft) =>
          entryDescription(draft.kind === 'interest' ? 'interest' : 'borrow', direction === 'owe')
      },
      {
        name: 'amount',
        label: 'Сума',
        kind: 'number',
        unit: () => d?.currency ?? '',
        hint: 'Залишок боргу зросте на цю суму.'
      },
      {
        name: 'at',
        label: 'Дата',
        kind: 'date',
        hint: 'Не раніше дати «Станом на» боргу.'
      },
      { name: 'note', label: 'Нотатка', kind: 'text', folded: true }
    ]
  },
  fixed: (ctx) => ({ debtId: ctx.target })
}
