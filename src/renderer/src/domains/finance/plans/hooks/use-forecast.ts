import { useEffect, useMemo, useState } from 'react'
import { forecastPlans, type PlanForecast, type PlanOptions } from '@shared/domain/plan-engine'
import { reportError } from '@/api/errors'
import OptionsWorker from '../model/options.worker?worker'
import type { OptionsRequest, OptionsResponse } from '../model/options.worker'
import type { PlanContext } from '@shared/domain/plans'
import { calculateRate } from '@shared/domain/finance'
import { useInPlaceApi } from '@/api/query'
import { loadRateCalc } from '@/lib/platform/rate-calc-storage'

/**
 * The finances the plans count from (one query) and the forecast of every plan, computed here by the shared engine:
 * the code computes, the answer is never stored. Recomputed whenever anything in Фінанси changes.
 */
export function useForecast(): ReturnType<typeof useInPlaceApi<'plans', 'context'>> & {
  forecast: PlanForecast | null
} {
  const query = useInPlaceApi('plans', 'context')
  const forecast = useMemo<PlanForecast | null>(
    () => (query.data ? forecastPlans(query.data) : null),
    [query.data]
  )
  return { ...query, forecast }
}

/** One worker for the page; a newer request stops the one still counting (its answer would be stale anyway). */
let worker: Worker | null = null
let busy = false
let seq = 0

function post(req: Omit<OptionsRequest, 'seq'>, done: (r: OptionsResponse) => void): () => void {
  if (worker && busy) {
    worker.terminate()
    worker = null
  }
  worker ??= new OptionsWorker()
  const w = worker
  const mine = ++seq
  busy = true
  const onMessage = (e: MessageEvent<OptionsResponse>): void => {
    if (e.data.seq !== mine) return
    busy = false
    if (e.data.error) reportError(new Error(`plan options: ${e.data.error}`))
    done(e.data)
  }
  const onError = (e: ErrorEvent): void => {
    busy = false
    reportError(new Error(`plan options worker: ${e.message}`))
    done({ seq: mine, options: null, ms: 0, error: e.message })
  }
  w.addEventListener('message', onMessage)
  w.addEventListener('error', onError)
  w.postMessage({ ...req, seq: mine } satisfies OptionsRequest)
  return () => {
    w.removeEventListener('message', onMessage)
    w.removeEventListener('error', onError)
  }
}

/**
 * What would make the open plan fit — dozens of re-counts, in a worker: the window never freezes. Only for the plan on
 * screen and only when it doesn't fit; while counting, `pending`. The context keeps its identity while nothing changed
 * (main sends a midnight «now», the query cache shares equal data), so unrelated changes don't start a new count.
 */
export function usePlanOptions(
  ctx: PlanContext | undefined,
  id: string | null,
  late: boolean
): { options: PlanOptions | null; pending: boolean } {
  const [result, setResult] = useState<{
    ctx: PlanContext | undefined
    id: string | null
    options: PlanOptions | null
  } | null>(null)
  useEffect(() => {
    if (!ctx || !id || !late) return
    return post({ ctx, id }, (r) => setResult({ ctx, id, options: r.options }))
  }, [ctx, id, late])
  const fresh = !!result && result.ctx === ctx && result.id === id
  return { options: late && fresh ? result.options : null, pending: late && !fresh }
}
/**
 * «≈ N годин»: the extra income per month in hours at the rate of «Калькулятор ставки» (what reaches the card after
 * the platform and withdrawal fees and taxes). The dollar's selling rate: the plans' own (even when no plan uses
 * dollars), else the latest withdrawal. `calc` — the calculator was never filled (or gives no rate); `rate` — it is,
 * only the dollar's rate is missing.
 */
export function hoursFor(
  extraBase: number,
  f: PlanForecast,
  ctx: PlanContext
):
  | { kind: 'hours'; hours: number; hourly: number }
  | { kind: 'calc' }
  | { kind: 'rate'; hourly: number } {
  const { input, saved } = loadRateCalc()
  if (!saved) return { kind: 'calc' }
  const r = calculateRate(input)
  const keep =
    (1 - input.feePercent / 100) *
    (1 - (input.withdrawalFeePercent ?? 0) / 100) *
    (1 - (input.taxPercent ?? 0) / 100)
  if (!(r.hourlyRate > 0) || !(keep > 0)) return { kind: 'calc' }
  const usd =
    f.base === 'USD'
      ? 1
      : (f.rates.find((x) => x.currency === 'USD')?.sell ??
        ctx.settings.rates.find((x) => x.currency === 'USD')?.sell ??
        ctx.autoRates?.find((x) => x.currency === 'USD')?.sell ??
        ctx.lastRates.find((x) => x.currency === 'USD')?.rate)
  if (!usd) return { kind: 'rate', hourly: r.hourlyRate }
  const perHour = r.hourlyRate * keep * usd
  return { kind: 'hours', hours: Math.ceil(extraBase / perHour), hourly: r.hourlyRate }
}
