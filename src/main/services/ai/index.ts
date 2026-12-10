import type { AiApi } from '@shared/api'
import {
  aiCancelSchema,
  aiSuggestTagsSchema,
  type AiSuggestTagsInput,
  type AiTagSuggestion,
  type AiTestResult
} from '@shared/domain/ai'
import { dayKey, NotFoundError, UserError } from '../../core/util'
import { log } from '../../core/logger'
import {
  AiCancelledError,
  AiOverloadedError,
  type AiConnection,
  type AiReply,
  type AiRequest
} from './adapter'
import { buildTagPrompt, parseTagReply, TAG_SYSTEM, toSuggestions } from './tags'
import { AiConfig, NOT_CHAT_MODEL, SETTINGS_HINT, TIMEOUT } from './config'
import { addRequest, monthOf, requestCost, requestTokens } from './usage'

/** Extra limits of one request: a shorter wait, and a helper request that must leave the person's last one. */
export interface AiSendLimits {
  /** At most this long per attempt (instead of the cloud / local default). */
  timeoutMs?: number
  /** A helper request (the search expansion): refused when it would take the last request of the day. */
  helper?: boolean
  /**
   * The feature's own stop (the expansion's deadline): joined with the request's controller, so the request really
   * ends — no retries, no spare model, nothing counted. `cancel(key)` still stops it as well.
   */
  signal?: AbortSignal
}

/**
 * «Штучний інтелект» on the person's own key. Requests go only from main (net.fetch); the key is stored with
 * the OS keychain and never reaches the renderer — the status shows its last four characters. A daily cap on
 * requests guards the bill; today's requests and tokens are counted and survive a restart.
 */
export class AiService extends AiConfig {
  /**
   * One model call: the daily cap first, usage counted from the answer, cancellable through `cancel(key)` —
   * the key its feature gave it (null — only `cancel()` without a key, or a provider switch, stops it).
   */
  private async send(
    conn: AiConnection,
    req: Omit<AiRequest, 'timeoutMs' | 'signal'>,
    key: string | null = null,
    limits: AiSendLimits = {}
  ): Promise<AiReply> {
    const s = this.settings
    const before = this.usage()
    if (limits.helper && before.requests + 1 >= s.dailyLimit)
      throw new UserError('Останній запит дня лишається для відповіді')
    if (before.requests >= s.dailyLimit)
      throw new UserError(
        `Денний ліміт вичерпано: ${before.requests} з ${s.dailyLimit} запитів. Змінити його можна в ${SETTINGS_HINT}`
      )
    if (limits.signal?.aborted) throw new AiCancelledError()
    const controller = new AbortController()
    this.inflight.set(controller, key)
    const stop = (): void => controller.abort()
    limits.signal?.addEventListener('abort', stop, { once: true })
    const timeoutMs = Math.min(
      conn.local ? TIMEOUT.local : TIMEOUT.cloud,
      limits.timeoutMs ?? Number.POSITIVE_INFINITY
    )
    try {
      const adapter = this.deps.adapters[conn.preset.protocol]
      let model = conn.model
      if (!model) {
        // LM Studio (or a local server) without a model chosen: the one it has loaded.
        model = (await adapter.models(conn, { timeoutMs, signal: controller.signal }))[0] ?? ''
        if (!model)
          throw new UserError(
            `У ${conn.preset.short} не завантажено жодної моделі — завантажте модель і спробуйте ще раз`
          )
      }
      const call = (m: string): ReturnType<typeof adapter.complete> =>
        adapter.complete({ ...conn, model: m }, { ...req, timeoutMs, signal: controller.signal })
      let reply: Awaited<ReturnType<typeof adapter.complete>>
      let used = model
      try {
        reply = await call(model)
      } catch (e) {
        // Still overloaded after the retries: the preset's spare model, once — only while the model field is
        // empty (the preset's own choice), never instead of a model the person picked.
        const spare = conn.preset.fallbackModel
        if (!(e instanceof AiOverloadedError) || !spare || this.settings.model || spare === model)
          throw e
        log.warn(`[ai] ${conn.preset.id} ${model} overloaded, trying ${spare}`)
        reply = await call(spare)
        used = spare
      }
      this.count(conn, used, used === model, req, reply)
      return reply
    } finally {
      limits.signal?.removeEventListener('abort', stop)
      this.inflight.delete(controller)
    }
  }

  /**
   * Today's counter (the daily limit) and this month's tokens and approximate cost. The person's own price is for
   * the model they chose (`chosen`); the preset's spare model is counted with its typical price, or none.
   */
  private count(
    conn: AiConnection,
    model: string,
    chosen: boolean,
    req: Omit<AiRequest, 'timeoutMs' | 'signal'>,
    reply: AiReply
  ): void {
    const tokens = requestTokens(req, reply)
    const u = this.usage()
    this.deps.store.aiUsage = {
      day: u.day,
      requests: u.requests + 1,
      inputTokens: u.inputTokens + tokens.input,
      outputTokens: u.outputTokens + tokens.output
    }
    const price = this.price({ preset: conn.preset.id, model, local: conn.local, own: chosen })
    this.deps.store.aiMonths = addRequest(
      this.deps.store.aiMonths,
      monthOf(dayKey(this.now())),
      tokens,
      requestCost(tokens, price)
    )
  }

  /** «Перевірити підключення»: a tiny request (no record text), works before the switch is on. */
  async test(): Promise<AiTestResult> {
    const conn = this.connection()
    const started = this.now()
    const reply = await this.send(conn, {
      system: 'You are a connection check. Reply with the single word OK.',
      prompt: 'ping',
      // Room for a reasoning model's thinking before the one word.
      maxTokens: 512,
      effort: 'low'
    })
    log.info(`[ai] ${conn.preset.id} connection ok (${reply.model})`)
    return { model: reply.model, ms: this.now() - started }
  }

  /**
   * «Модель» in the settings: the chat models the chosen provider offers this key, sorted. Not a generation —
   * no daily limit, no usage; works before the switch is on, like the connection check.
   */
  async models(): Promise<string[]> {
    const conn = this.connection()
    const controller = new AbortController()
    this.inflight.set(controller, null)
    try {
      const list = await this.deps.adapters[conn.preset.protocol].models(conn, {
        timeoutMs: conn.local ? TIMEOUT.local : TIMEOUT.cloud,
        signal: controller.signal
      })
      return [...new Set(list)]
        .filter((id) => !NOT_CHAT_MODEL.test(id))
        .sort((a, b) => a.localeCompare(b))
    } finally {
      this.inflight.delete(controller)
    }
  }

  /**
   * Checks before a feature's request: AI is switched on and set up; a cloud provider gets record texts only
   * after the person agreed once — `consent` says they just did in the warning, and it is remembered.
   */
  private ready(opts: { recordText: boolean; consent?: boolean }): AiConnection {
    const s = this.settings
    if (!s.enabled)
      throw new UserError(`Штучний інтелект вимкнено — увімкніть його в ${SETTINGS_HINT}`)
    const conn = this.connection()
    if (opts.recordText && !conn.local && !s.consented.includes(s.preset)) {
      if (!opts.consent)
        throw new UserError(
          `Спершу підтвердьте, що текст запису можна надіслати ${conn.preset.short}`
        )
      this.deps.store.updateAiSettings({ ...s, consented: [...s.consented, s.preset] })
    }
    return conn
  }

  /**
   * One request of a feature (the chat): the same checks, daily limit and usage counter as every other one.
   * `recordText` — the request carries texts of the person's records (asks for consent before the cloud); `key` —
   * what `cancel(key)` stops it by.
   */
  async request(
    req: Omit<AiRequest, 'timeoutMs' | 'signal'>,
    opts: { recordText: boolean; consent?: boolean; key?: string } & AiSendLimits
  ): Promise<AiReply> {
    return this.send(this.ready(opts), req, opts.key ?? null, opts)
  }

  async suggestTags(input: AiSuggestTagsInput): Promise<AiTagSuggestion[]> {
    const { ref, consent, key } = aiSuggestTagsSchema.parse(input)
    const conn = this.ready({ recordText: true, consent })
    const text = this.deps.records.text(ref)
    if (!text) throw new NotFoundError(ref.type, ref.id)
    if (!text.title.trim() && !text.body.trim())
      throw new UserError('Запис порожній — додайте текст, і ШІ запропонує мітки')
    const existing = this.deps.records.allTags()
    const current = this.deps.records.tagsOf(ref)
    const reply = await this.send(
      conn,
      {
        system: TAG_SYSTEM,
        prompt: buildTagPrompt({ ...text, existing, current }),
        maxTokens: 2048,
        effort: 'low'
      },
      key ?? null
    )
    const suggestions = toSuggestions(parseTagReply(reply.text), existing, current)
    if (!suggestions.length) {
      log.warn(`[ai] no tags in the answer (${reply.text.length} chars)`)
      throw new UserError(
        'ШІ не запропонував нових міток — спробуйте ще раз або додайте більше тексту'
      )
    }
    return suggestions
  }

  api(): AiApi {
    return {
      status: async () => this.status(),
      setConfig: async (patch) => this.setConfig(patch),
      setKey: async (args) => this.setKey(args),
      clearKey: async () => this.clearKey(),
      test: () => this.test(),
      models: () => this.models(),
      suggestTags: (input) => this.suggestTags(input),
      cancel: async (input) => this.cancel(aiCancelSchema.parse(input)?.key ?? null)
    }
  }
}

export type { AiStore, AiSecrets, AiRecords, AiDeps } from './config'
