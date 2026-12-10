/**
 * «Приблизна вартість»: the tokens of one request (the provider's count, or an estimate by the text length when it
 * sent none), its cost by the price per 1M tokens, and the monthly totals in config.json — pure functions, covered
 * by unit tests.
 */

import type { AiMonthUsage, AiPriceValue } from '@shared/domain/ai'
import { tokenCount, type AiReply, type AiRequest } from './adapter'

/** Characters per token for an estimate (Cyrillic costs more than English: on the safe side). */
export const ESTIMATE_CHARS_PER_TOKEN = 3

/** Months kept: this one and the previous one. */
const MONTHS_KEPT = 2

export interface RequestTokens {
  input: number
  output: number
  /** The provider didn't say: estimated from the text. */
  estimated: boolean
}

const estimate = (chars: number): number => Math.ceil(chars / ESTIMATE_CHARS_PER_TOKEN)

/** The provider's count; without one — the sent and the received text divided by ESTIMATE_CHARS_PER_TOKEN. */
export function requestTokens(
  req: Pick<AiRequest, 'system' | 'prompt' | 'history'>,
  reply: AiReply
): RequestTokens {
  if (!reply.noUsage)
    // Checked again: a stored NaN or a negative would reset the whole month on the next read.
    return {
      input: tokenCount(reply.inputTokens) ?? 0,
      output: tokenCount(reply.outputTokens) ?? 0,
      estimated: false
    }
  const sent =
    req.system.length +
    req.prompt.length +
    (req.history ?? []).reduce((n, t) => n + t.text.length, 0)
  return { input: estimate(sent), output: estimate(reply.text.length), estimated: true }
}

/** USD of one request; null — no price (neither part set). A part left empty counts as nothing. */
export function requestCost(
  tokens: Pick<RequestTokens, 'input' | 'output'>,
  price: { input: number | null; output: number | null } | null
): number | null {
  if (!price || (price.input === null && price.output === null)) return null
  const cost = ((price.input ?? 0) * tokens.input + (price.output ?? 0) * tokens.output) / 1_000_000
  return Number.isFinite(cost) && cost >= 0 ? cost : null
}

/** `YYYY-MM` of a local day key (`YYYY-MM-DD`). */
export const monthOf = (dayKey: string): string => dayKey.slice(0, 7)

/** The month before `YYYY-MM`. */
export function previousMonth(month: string): string {
  const [y, m] = month.split('-').map(Number)
  return m === 1 ? `${y - 1}-12` : `${y}-${String(m - 1).padStart(2, '0')}`
}

export const emptyMonth = (month: string): AiMonthUsage => ({
  month,
  requests: 0,
  inputTokens: 0,
  outputTokens: 0,
  estimated: 0,
  cost: 0,
  priced: 0,
  unpriced: 0
})

/** The months with one more request in `month`; only this month and the one before it are kept. */
export function addRequest(
  months: AiMonthUsage[],
  month: string,
  tokens: RequestTokens,
  cost: number | null
): AiMonthUsage[] {
  const cur = months.find((m) => m.month === month) ?? emptyMonth(month)
  const next: AiMonthUsage = {
    month,
    requests: cur.requests + 1,
    inputTokens: cur.inputTokens + tokens.input,
    outputTokens: cur.outputTokens + tokens.output,
    estimated: cur.estimated + (tokens.estimated ? 1 : 0),
    cost: cur.cost + (cost ?? 0),
    priced: cur.priced + (cost === null ? 0 : 1),
    unpriced: cur.unpriced + (cost === null ? 1 : 0)
  }
  const keep = new Set([month, previousMonth(month)])
  return [next, ...months.filter((m) => m.month !== month && keep.has(m.month))]
    .sort((a, b) => b.month.localeCompare(a.month))
    .slice(0, MONTHS_KEPT)
}

/** This month (zeros when nothing was asked yet) and the previous one, if it had requests. */
export function monthsStatus(
  months: AiMonthUsage[],
  month: string
): { month: AiMonthUsage; previousMonth: AiMonthUsage | null } {
  const prev = months.find((m) => m.month === previousMonth(month))
  return {
    month: months.find((m) => m.month === month) ?? emptyMonth(month),
    previousMonth: prev && prev.requests > 0 ? prev : null
  }
}

/** The price a request is counted with: on this computer — free; else the person's, else the typical one. */
export function effectivePrice(opts: {
  local: boolean
  custom: { input: number | null; output: number | null } | null
  typical: AiPriceValue | null
}): { input: number | null; output: number | null } {
  if (opts.local) return { input: 0, output: 0 }
  if (opts.custom) return opts.custom
  return opts.typical
    ? { input: opts.typical.input, output: opts.typical.output }
    : { input: null, output: null }
}
