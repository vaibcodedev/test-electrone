/**
 * The options of a plan that doesn't fit (dozens of full re-counts) off the window's thread: the page never freezes.
 * A request carries its own number; the answer comes back with it, so the page can drop a stale one.
 */
import { planOptions, type PlanOptions } from '@shared/domain/plan-engine'
import type { PlanContext } from '@shared/domain/plans'

export interface OptionsRequest {
  seq: number
  ctx: PlanContext
  id: string
}

export interface OptionsResponse {
  seq: number
  options: PlanOptions | null
  /** Milliseconds the count took (shown nowhere; for the log and the tests). */
  ms: number
  error?: string
}

const scope = self as unknown as {
  onmessage: ((e: MessageEvent<OptionsRequest>) => void) | null
  postMessage(message: OptionsResponse): void
}

scope.onmessage = (e) => {
  const { seq, ctx, id } = e.data
  const t = performance.now()
  try {
    scope.postMessage({ seq, options: planOptions(ctx, id), ms: performance.now() - t })
  } catch (err) {
    scope.postMessage({ seq, options: null, ms: performance.now() - t, error: String(err) })
  }
}
