import { type Plan } from '@shared/domain/plans'
import type { PlanForecast, PlanOptions, PlanResult } from '@shared/domain/plan-engine'
import { plural } from '@/lib/format/format'
import { approx, money, monthText } from './labels'

const months = (n: number): string => `${n} ${plural(n, ['місяць', 'місяці', 'місяців'])}`

/** A payoff plan's «Уже відкладено» in the verdict: where it goes and what of it the debts don't need. */
function savedText(r: PlanResult): string {
  if (r.kind !== 'payoff' || r.saved <= 0) return ''
  return (
    (r.savedUsed > 0
      ? `Уже відкладені ${money(r.savedUsed, r.currency)} ідуть у борги в перший місяць плану. `
      : '') +
    (r.savedExcess > 0
      ? `${money(r.savedExcess, r.currency)} з відкладеного боргам не потрібні — іншим планам вони не йдуть. `
      : '')
  )
}

/** The answer in one sentence and one number: the first thing the plan shows. */
export function verdict(
  p: Plan,
  r: PlanResult,
  f: PlanForecast,
  o: PlanOptions | null
): { title: string; big?: string; caption?: string } {
  const earnMore = o?.earnMore ?? null
  const cur = r.currency
  const until = monthText(r.deadline)
  const available = r.breakdown?.available ?? 0
  const availNative =
    cur === f.base ? available : available / (f.rates.find((x) => x.currency === cur)?.buy ?? 1)
  switch (r.status) {
    case 'needs-rate':
      return {
        title: `Вкажіть курс ${f.missingRates.join(', ')}`,
        caption:
          'Без курсу план не рахується: перерахунок один до одного був би неправдою. Курси — нижче.'
      }
    case 'needs-terms':
      return {
        title: 'Вкажіть платіж розстрочки',
        caption: `${f.missingTerms.map((d) => `«${d.title}»`).join(', ')}: немає ні щомісячного платежу, ні кількості платежів, тож невідомо, скільки віддавати щомісяця. Вгадувати план не буде — вкажіть одне з двох у боргу, і все порахується.`
      }
    case 'invalid':
      return { title: 'План не порахувати', caption: r.problem ?? undefined }
    case 'nothing':
      return {
        title: 'Платити нічого',
        caption:
          'Обрані борги вже закриті або в кошику. Змініть борги плану в «Редагувати».' +
          (r.saved > 0
            ? ` Уже відкладені ${money(r.saved, cur)} план нікуди не спрямовує й іншим планам не віддає.`
            : '')
      }
    case 'done':
      return {
        title: 'Ціль уже досягнута',
        big: money(r.saved, cur),
        caption: `Відкладено ${money(r.saved, cur)} з ${money(r.target, cur)}.`
      }
    case 'fits': {
      if (p.kind === 'payoff') {
        const last = r.debts
          .map((d) => d.closesAt)
          .filter((m): m is string => !!m)
          .sort()
          .at(-1)
        return {
          title: `Закриєте борги до ${until}`,
          big:
            r.monthly > 0
              ? `+${money(r.monthly, cur)} на місяць`
              : r.savedUsed > 0
                ? 'Досить уже відкладеного'
                : 'Мінімальних платежів досить',
          caption:
            (r.monthly > 0 ? 'Понад обов’язкові платежі. ' : '') +
            savedText(r) +
            (last
              ? `Останній борг закриється ${monthText(last) === until ? 'в останній місяць плану' : `не пізніше ${monthText(last)}`}.`
              : '')
        }
      }
      const even = Math.abs(r.firstMonth - r.monthly) < 1
      return {
        title: `Встигаєте до ${until}`,
        big: `${money(r.monthly, cur)} на місяць`,
        caption: even
          ? `Відкладайте стільки щомісяця з ${monthText(r.start)}: ${months(r.months)}.`
          : `Перший місяць — ${money(r.firstMonth, cur)}, далі за графіком нижче.`
      }
    }
    case 'short':
      if (p.kind === 'payoff') {
        const closed = r.debts.filter((d) => d.leftAtDeadline <= 0.005).map((d) => d.title)
        const left = r.debts.filter((d) => d.leftAtDeadline > 0.005)
        return {
          title: `Не встигаєте закрити всі борги до ${until}`,
          big: earnMore ? `бракує ${approx(earnMore, f.base)} на місяць` : undefined,
          caption: [
            savedText(r).trim(),
            closed.length
              ? `Закриються: ${closed.join(', ')}.`
              : 'До терміну жоден борг не закриється повністю.',
            left.length
              ? `Лишиться: ${left.map((d) => `${d.title} ${approx(d.leftAtDeadline, d.currency)}`).join(', ')}.`
              : 'На папері борги закриваються обов’язковими платежами, але доходу не вистачає навіть на них.'
          ]
            .filter(Boolean)
            .join(' ')
        }
      }
      return {
        title: `Не встигаєте до ${until}`,
        big: `бракує ${money(earnMore ?? Math.max(0, r.monthly - availNative), earnMore ? f.base : cur)} на місяць`,
        caption: `Треба ${money(r.monthly, cur)} на місяць, а для плану вільно ${money(availNative, cur)}. До ${until} набереться ${money(r.byDeadline, cur)} з ${money(r.target, cur)}.`
      }
    case 'past':
      return {
        title: `Термін — ${until} — уже минув`,
        big: o?.deadline ? `до ${monthText(o.deadline)}` : undefined,
        caption: o?.deadline
          ? 'Із цими цифрами ціль буде досягнута тоді. Перенесіть термін нижче.'
          : 'Із цими цифрами за 20 років не набирається.'
      }
  }
}

const late = (status: string): boolean => status === 'short' || status === 'past'

/**
 * A late plan (short of money or past its deadline) behind a higher-priority plan that is late too: that plan's title —
 * it takes the money first. Null otherwise.
 */
export function blockerOf(
  p: Pick<Plan, 'id'>,
  r: Pick<PlanResult, 'status'>,
  f: Pick<PlanForecast, 'plans'>,
  plans: Pick<Plan, 'id' | 'title'>[]
): string | null {
  if (!late(r.status)) return null
  const above = plans.slice(
    0,
    Math.max(
      0,
      plans.findIndex((x) => x.id === p.id)
    )
  )
  return above.find((x) => late(f.plans.find((y) => y.id === x.id)?.status ?? ''))?.title ?? null
}
