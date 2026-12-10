/**
 * «Розумний пошук по базі»: before «Шукати в моїй базі» searches, the model gets the question — and nothing else, no
 * record and no base context — and returns related words, synonyms and other forms (uk/en). Its answer is only a word
 * list: parsed strictly (letters, digits, a hyphen; no FTS operators or quotes), at most EXPAND_MAX words. A failure
 * (network, limit, timeout, garbage) never fails the chat: the search goes by the question's own words as before.
 * The records found still pass the same privacy filter (`registry.aiVisible`) — a synonym can't reach a private type.
 */

import { z } from 'zod'
import type { EntityRef } from '@shared/domain/common'
import { log } from '../../core/logger'
import { AiCancelledError } from './adapter'
import type { AiQueryExpander, AiRequester } from './chat-deps'

/** Words from the model, at most. */
export const EXPAND_MAX = 12
export const EXPAND_WORD_MAX = 40
/** The whole expansion, retries included: the chat answer must not wait long for it. */
export const EXPAND_TIMEOUT_MS = 8000
/** Questions remembered for the session (the same question is not expanded twice). */
const CACHE_SIZE = 50
/** A question longer than this is cut before it goes out (a pasted text is not a search query). */
const QUESTION_MAX = 500
/** An answer is read up to this many characters: a model that writes an essay gets its first words only. */
const ANSWER_MAX = 2000

export const EXPAND_SYSTEM = [
  'Vault search expansion. You widen a search query for a personal knowledge base written in Ukrainian and English.',
  'Reply with ONLY a comma-separated list of at most 12 single words: synonyms, related terms and other forms of the',
  'key words of the query, in Ukrainian and English (e.g. «оплата» → оплата, платіж, рахунок, інвойс, виплата,',
  'payment, invoice). No explanations, no numbering, no quotes, no sentences.'
].join('\n')

const WORD = /^[\p{L}\p{N}]+(?:-[\p{L}\p{N}]+)*$/u
/** FTS5 keywords: they are quoted in a MATCH anyway, but never worth a search on their own. */
const FTS_OPERATORS = new Set(['and', 'or', 'not', 'near'])

export const expansionWordSchema = z
  .string()
  .min(2)
  .max(EXPAND_WORD_MAX)
  .regex(WORD)
  .refine((w) => !FTS_OPERATORS.has(w))

/**
 * The model's answer → search words: split by commas, semicolons and lines; list marks and edge punctuation dropped;
 * an item of more than three words (a sentence, an explanation) skipped whole; lower case; no duplicates.
 */
export function parseExpansion(text: string): string[] {
  const body = text
    .slice(0, ANSWER_MAX)
    .normalize('NFKC')
    .replace(/<think>[\s\S]*?(<\/think>|$)/gi, ' ')
    .replace(/```[\w-]*/g, ' ')
    // «зв’язок», «пам’ять»: the index splits a word at an apostrophe, so the search does too.
    .replace(/['’‘ʼ]/g, ' ')
  const out: string[] = []
  for (const item of body.split(/[,;\n\r\t|/]+/)) {
    const parts = item
      .replace(/^\s*(?:[-*•–]|\d+[.)])\s*/, '')
      .toLocaleLowerCase('uk')
      .split(/\s+/)
      .map((w) => w.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, ''))
      .filter(Boolean)
    if (parts.length > 3) continue
    for (const w of parts) {
      if (!expansionWordSchema.safeParse(w).success || out.includes(w)) continue
      out.push(w)
      if (out.length === EXPAND_MAX) return out
    }
  }
  return out
}

/**
 * A synonym as a search prefix: a longer word loses its last two letters (at least five stay), so other forms of it
 * match too — the model says «рахунок», the record says «Рахунки» («рахун*» finds both).
 */
export function synonymStem(word: string): string {
  return word.length > 5 ? word.slice(0, Math.max(5, word.length - 2)) : word
}

/**
 * A question that reads as an exact thing to find — an address, an e-mail, a path, code, an identifier or an error
 * code, a quoted phrase: synonyms would only add noise, so it is searched as typed.
 */
export function looksExact(question: string): boolean {
  const t = question.trim()
  return (
    /^["«“„'].*["»”'"]$/s.test(t) ||
    /[a-z][a-z0-9+.-]*:\/\/|\bwww\.|\S@\S+\.\S/i.test(t) ||
    /[{}[\]<>=;$`\\]|=>|::/.test(t) ||
    /[A-Za-z0-9]_[A-Za-z0-9]|\b[a-z]+[A-Z][a-zA-Z]*\b|\b[A-Za-z]+\d{2,}\b|[A-Za-z0-9]\.[A-Za-z]{2,}\b/.test(
      t
    ) ||
    /\b[0-9a-f]{8}-[0-9a-f]{4}\b|\b[0-9a-f]{12,}\b/i.test(t)
  )
}

/** Timeouts in a row after which a slow (often local) model is not asked again this session. */
export const EXPAND_TIMEOUTS_MAX = 2

/** What the expander needs to know before asking (AiService's status, wired by the container). */
export interface AiExpansionState {
  /** AI is on and set up, and «Розумний пошук по базі» is on. */
  enabled: boolean
  /** The question may go to this provider: it is on this computer, or the person already agreed. */
  consented: boolean
  /** Provider, address and model: another one starts the session's memory (cache, timeouts) anew. */
  connection: string
}

/**
 * Asks the configured model for more words, once per question in a session. Counted in the usage like any request,
 * never shown as a message; the chat's «Зупинити» (its key) stops it — then the chat stops too. Its own deadline
 * really ends the request; after EXPAND_TIMEOUTS_MAX timeouts in a row the model is not asked until the connection
 * changes. Before the person agreed to send texts to a cloud provider nothing is asked: the question would go out
 * ahead of the warning.
 */
export class QueryExpander implements AiQueryExpander {
  private readonly cache = new Map<string, string[]>()
  private timeouts = 0
  private connection = ''

  constructor(
    private readonly deps: {
      ai: AiRequester
      state: () => AiExpansionState
      timeoutMs?: number
    }
  ) {}

  async expand(question: string, key?: string): Promise<string[]> {
    const state = this.deps.state()
    if (state.connection !== this.connection) {
      this.connection = state.connection
      this.cache.clear()
      this.timeouts = 0
    }
    if (!state.enabled || !state.consented || this.timeouts >= EXPAND_TIMEOUTS_MAX) return []
    if (looksExact(question)) return []
    const q = question.normalize('NFKC').replace(/\s+/g, ' ').trim().slice(0, QUESTION_MAX)
    if (!q) return []
    const id = q.toLocaleLowerCase('uk')
    const cached = this.cache.get(id)
    if (cached) {
      // Least recently used goes first: the one just asked moves to the end.
      this.cache.delete(id)
      this.cache.set(id, cached)
      return cached
    }
    const timeoutMs = this.deps.timeoutMs ?? EXPAND_TIMEOUT_MS
    const deadline = new AbortController()
    let timer: ReturnType<typeof setTimeout> | undefined
    try {
      // The race covers a request that ignores the signal; the abort ends the real one.
      const reply = await Promise.race([
        this.deps.ai.request(
          { system: EXPAND_SYSTEM, prompt: q, maxTokens: 1024, effort: 'low' },
          { recordText: false, key, timeoutMs, helper: true, signal: deadline.signal }
        ),
        new Promise<null>((resolve) => {
          timer = setTimeout(() => {
            deadline.abort()
            resolve(null)
          }, timeoutMs)
        })
      ])
      if (!reply) return this.timedOut(timeoutMs)
      this.timeouts = 0
      const words = parseExpansion(reply.text)
      this.cache.set(id, words)
      if (this.cache.size > CACHE_SIZE) this.cache.delete(this.cache.keys().next().value as string)
      log.info(`[ai] search expansion: ${words.length} words`)
      return words
    } catch (e) {
      if (deadline.signal.aborted) return this.timedOut(timeoutMs)
      if (e instanceof AiCancelledError) throw e
      // The reason only (a Ukrainian sentence of ours), never the question.
      log.warn(`[ai] search expansion skipped: ${(e as Error).message}`)
      return []
    } finally {
      clearTimeout(timer)
    }
  }

  private timedOut(ms: number): string[] {
    this.timeouts++
    log.warn(
      `[ai] search expansion: no answer in ${ms} ms${this.timeouts >= EXPAND_TIMEOUTS_MAX ? ', off for this session' : ''}`
    )
    return []
  }
}

/** One result list of the search, best first, and how much a place in it is worth. */
export interface RankedList {
  refs: EntityRef[]
  weight: number
}

/** Reciprocal rank: a place lower in a list counts less, smoothly. */
const RANK_K = 10

/**
 * Merges the lists by weighted reciprocal rank: a record's score is the sum of `weight / (RANK_K + place)` over the
 * lists it is in. The question's own words weigh more than the synonyms, so a record found by them stays above one
 * found only by a synonym; a record found both ways goes up.
 */
export function mergeRanked(lists: RankedList[], limit: number): EntityRef[] {
  const score = new Map<string, { ref: EntityRef; score: number; first: number }>()
  let order = 0
  for (const list of lists)
    list.refs.forEach((ref, place) => {
      const id = `${ref.type}:${ref.id}`
      const s = score.get(id) ?? { ref, score: 0, first: order++ }
      s.score += list.weight / (RANK_K + place)
      score.set(id, s)
    })
  return [...score.values()]
    .sort((a, b) => b.score - a.score || a.first - b.first)
    .slice(0, limit)
    .map((s) => s.ref)
}
