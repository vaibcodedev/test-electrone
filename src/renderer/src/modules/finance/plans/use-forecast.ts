import { useMemo } from 'react'
import {
  forecastPlans,
  planOptions,
  type PlanForecast,
  type PlanOptions
} from '@shared/domain/plan-engine'
import type { PlanContext } from '@shared/domain/plans'
import { calculateRate } from '@shared/domain/finance'
import { useInPlaceApi } from '@/lib/query'
import { loadRateCalc } from '../../freelance/rate-calc-storage'

/**
 * The finances the plans count from (one query) and the forecast of every plan, computed here by the shared engine:
 * the code computes, the answer is never stored. Recomputed whenever anything in Фінанси changes.
 */
export function useForecast() {
  const query = useInPlaceApi('plans', 'context')
  const forecast = useMemo<PlanForecast | null>(
    () => (query.data ? forecastPlans(query.data) : null),
    [query.data]
  )
  return { ...query, forecast }
}

/**
 * What would make the open plan fit — dozens of re-counts, so only for the plan on screen and only when it doesn't fit.
 * The context keeps its identity while nothing changed (main sends a midnight «now», the query cache shares equal data),
 * so this is not re-counted after unrelated changes.
 */
export function usePlanOptions(
  ctx: PlanContext | undefined,
  id: string | null,
  late: boolean
): PlanOptions | null {
  return useMemo(() => (ctx && id && late ? planOptions(ctx, id) : null), [ctx, id, late])
}

/**
 * «≈ N годин»: the extra income per month in hours at the rate of «Калькулятор ставки» (what reaches the card after
 * the platform and withdrawal fees and taxes). null — the calculator was never filled, or there is no USD rate.
 */
export function hoursFor(
  extraBase: number,
  f: PlanForecast
): { hours: number; hourly: number } | null {
  const { input, saved } = loadRateCalc()
  if (!saved) return null
  const r = calculateRate(input)
  const keep =
    (1 - input.feePercent / 100) *
    (1 - (input.withdrawalFeePercent ?? 0) / 100) *
    (1 - (input.taxPercent ?? 0) / 100)
  const usd = f.base === 'USD' ? 1 : f.rates.find((x) => x.currency === 'USD')?.sell
  if (!usd || !(r.hourlyRate > 0) || !(keep > 0)) return null
  const perHour = r.hourlyRate * keep * usd
  return { hours: Math.ceil(extraBase / perHour), hourly: r.hourlyRate }
}
