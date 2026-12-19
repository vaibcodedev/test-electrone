import type { PlanContext } from '@shared/domain/plans'

/** One thing the forecast lacks, with the way to fix it. */
export interface PlanGap {
  text: string
  action: string
  to: string
}

/** What the forecast lacks to be worth anything: said with a way to fix it. */
export function gapsOf(ctx: PlanContext): PlanGap[] {
  const out: PlanGap[] = []
  const anyIncome =
    ctx.regularIncomes.length > 0 ||
    !!ctx.settings.incomeOwn ||
    ctx.incomeHistory.some((h) => Object.keys(h.contracts).length || Object.keys(h.oneOff).length)
  if (!anyIncome)
    out.push({
      text: 'Доходів немає: ні регулярних, ні оплат за останні місяці.',
      action: 'Додати дохід',
      to: '/finance/income'
    })
  if (!ctx.livingLimits.length)
    out.push({
      text: 'Лімітів на життя немає: без них план вважає, що їжа й транспорт нічого не коштують.',
      action: 'Задати ліміти',
      to: '/finance/expenses'
    })
  return out
}
