import type { Currency } from '@shared/domain/crm'
import { EXPENSE_CATEGORY_LABEL } from '@shared/domain/finance'
import type { PlanContext } from '@shared/domain/plans'
import type { PlanBreakdown, PlanForecast, PlanResult } from '@shared/domain/plan-engine'
import { money, monthGen } from './labels'
import { joinAmounts, joinMoney } from './how-counted'

type LivingSuggestion = PlanForecast['living']['suggestions'][number]
type OtherSuggestion = PlanForecast['other']['suggestions'][number]

/**
 * What «Як пораховано» says about the plan's first month: the figures it explains (the breakdown, the debts due, the
 * limits, the suggestions not taken yet) and the states that change the wording. Null — nothing was counted.
 */
export interface HowCountedFacts {
  b: PlanBreakdown
  base: Currency
  debtRows: { title: string; amount: number; currency: Currency }[]
  living: { title: string; amount: number; currency: Currency }[]
  otherSuggest: OtherSuggestion[]
  /** The plan's first month is the current one: only what is still ahead counts. */
  current: boolean
  /** The current month is short and nothing in hand was said: the plan's first month pays for it. */
  handMissing: boolean
  payoffSaved: boolean
  anyForeign: boolean
  /** The margin took all that was left for the plans. */
  marginAll: boolean
}

export function howCountedFacts(
  f: PlanForecast,
  r: PlanResult,
  ctx: PlanContext
): HowCountedFacts | null {
  const b = r.breakdown
  if (!b) return null
  const row = f.months.find((m) => m.month === b.month)
  const settings = ctx.settings
  const thisMonth = f.months[0]
  return {
    b,
    base: f.base,
    debtRows: (row?.debtPayments ?? [])
      .filter((p) => p.required > 0)
      .map((p) => {
        const d = ctx.debts.find((x) => x.id === p.id)!
        return { title: d.title, amount: p.required, currency: d.currency }
      }),
    living: ctx.livingLimits.map((l) => ({
      title: EXPENSE_CATEGORY_LABEL[l.category],
      amount: l.amount,
      currency: l.currency
    })),
    otherSuggest: f.other.suggestions.filter(
      (s) =>
        !f.other.set.some((o) => o.currency === s.currency && Math.abs(o.amount - s.suggested) < 1)
    ),
    current: b.month === ctx.month,
    handMissing:
      !f.inHand.length && !!thisMonth && thisMonth.month === ctx.month && thisMonth.free < -0.5,
    payoffSaved: r.kind === 'payoff' && r.saved > 0,
    anyForeign: r.debts.some((d) => d.currency !== f.base),
    marginAll:
      b.margin > 0 &&
      b.margin < settings.margin - 0.5 &&
      b.free - b.covered - b.reserve <= b.margin + 0.5
  }
}

/** «Регулярні платежі»: each one a month; a yearly one is paid whole in its own month. */
export function regularText(f: PlanForecast): string {
  if (!f.regular.length) return 'Регулярних платежів немає.'
  const yearly = f.regular.some((s) => s.period === 'yearly')
  const list = joinMoney(
    f.regular.map((s) => ({ title: s.title, amount: s.monthly, currency: s.currency }))
  )
  return `${list}.${yearly ? ' Річні тут — частка на місяць; сплачуються вони повною сумою у свій місяць, і нестачу тоді розрахунок відкладає заздалегідь.' : ''}`
}

export const livingText = (living: HowCountedFacts['living']): string =>
  living.length
    ? `Ліміти: ${joinMoney(living)}. Покупки в цих категоріях уже всередині ліміту — вдруге не віднімаються.`
    : 'Лімітів на життя немає — без них план думає, що на їжу й транспорт нічого не йде.'

export const livingSuggestText = (s: LivingSuggestion): string =>
  `${EXPENSE_CATEGORY_LABEL[s.category]}: останні 3 місяці ${s.months.map((m) => money(m.amount, s.currency)).join(', ')} при ліміті ${money(s.limit, s.currency)}.`

export const otherText = (f: PlanForecast): string =>
  f.other.set.length
    ? `Ви вказали: ${f.other.set.map((o) => money(o.amount, o.currency)).join(' + ')} на місяць.`
    : 'Не враховано.'

export const otherSuggestText = (s: OtherSuggestion): string =>
  `За історією зазвичай ${money(s.typical, s.currency)} на місяць (${s.categories.map((c) => EXPENSE_CATEGORY_LABEL[c.category].toLowerCase()).join(', ')}).`

/** «Гроші на витрати до кінця місяця»: what was said, what is left of it, what the month took. */
export function inHandText(f: PlanForecast, x: HowCountedFacts): string {
  if (!f.inHand.length)
    return x.handMissing
      ? 'Не вказано — тому місяць у мінусі, і нестачу покривають наступні місяці. Якщо гроші на решту місяця вже є, вкажіть їх.'
      : 'Не вказано. Знадобиться, якщо витрати до кінця місяця більші за те, що ще надійде, а гроші на них уже є.'
  const left = joinAmounts(f.inHandLeft)
  const spent =
    left !== joinAmounts(f.inHand)
      ? ` Після цього відкладено на плани чи внесено в борги понад обов’язкове — лишилось ${left || 'нічого'}.`
      : ''
  const used =
    x.b.inHand > 0
      ? `Враховано ${money(x.b.inHand, x.base)} — стільки бракувало цьому місяцю; решта планам не дістається.`
      : 'Цьому місяцю вистачає й без них — планам вони не дістаються.'
  return `Ви вказали ${joinAmounts(f.inHand)}.${spent} ${used}`
}

/** «Вільно» below zero: why, and what to do about it. */
export function freeText(x: HowCountedFacts): string | undefined {
  if (x.b.free >= 0) return undefined
  return x.current && x.handMissing
    ? 'Те, що ще треба оплатити й витратити цього місяця, більше за те, що ще надійде. Якщо гроші на це вже є, вкажіть «Гроші на витрати до кінця місяця» вище; інакше нестачу покриють наступні місяці раніше за будь-який план.'
    : 'Обов’язкові витрати більші за дохід: нестача переходить на наступні місяці й покривається раніше за будь-який план.'
}

export const coveredText = (x: HowCountedFacts, month: string): string =>
  x.handMissing
    ? `Те, чого бракувало раніше, покривається першим — план отримує лише решту. Серед цього — нестача ${monthGen(month)}: витрати до кінця місяця більші за те, що ще надійде. Якщо гроші на них уже є, вкажіть «Гроші на витрати до кінця місяця».`
    : 'Те, чого бракувало раніше, покривається першим — план отримує лише решту.'

export const marginText = (margin: number, x: HowCountedFacts): string =>
  margin
    ? `Резерв на непередбачене: береться лише з того, що пішло б планам, тож нестачі не створює.${x.current ? ' У поточному місяці — частка за дні, що лишились.' : ''}${x.marginAll ? ' Узято все, що лишилось.' : ''}`
    : 'Без запасу будь-яка непередбачена витрата зсуне план.'

/** «Уже відкладено на ці борги»: how it goes into the debts, and what of it the debts don't need. */
export const savedUsedText = (r: PlanResult, x: HowCountedFacts): string =>
  r.savedUsed > 0
    ? `Іде в борги одразу, у перший місяць плану, за обраним порядком${x.anyForeign ? ' (борги у валюті — за курсом купівлі)' : ''}. Це не гроші місяця: іншим планам не дістаються.`
    : ''

export const savedExcessText = (r: PlanResult, base: Currency): string =>
  `Боргам плану не потрібні ${money(r.savedExcess, base)} з відкладеного ${money(r.saved, base)}: вони нікуди не йдуть. Зменште «Уже відкладено» або впишіть їх в інший план.`
