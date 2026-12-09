/**
 * ШІ у фінпланах: «Заповнити з фрази» in «Новий план» and «Пояснити розрахунок» of a plan. Two steps each: `preview*`
 * builds the request and returns it as text for the person to read; «Надіслати» (`draft` / `explain`) sends exactly
 * that request by its id — the renderer never hands main any text to send. Nothing is written to the base (the form
 * is filled in the renderer and created with the ordinary button), nothing goes to the chat history, and the journal
 * gets sizes only. Requests go through AiService: the same presets, fallback model, key, daily limit and errors.
 */
import { randomUUID } from 'crypto'
import type { PlanAiApi } from '@shared/api'
import { aiPreset, type AiStatus } from '@shared/domain/ai'
import { forecastPlans } from '@shared/domain/plan-engine'
import { monthOf, type PlanContext, type PlanSettings } from '@shared/domain/plans'
import {
  planAiPhraseSchema,
  planAiPlanSchema,
  planAiSendSchema,
  type PlanAiPreview,
  type PlanDraftResult,
  type PlanExplainResult
} from '@shared/domain/plan-ai'
import type { Currency } from '@shared/domain/crm'
import { now as clock, UserError } from '../../core/util'
import { log } from '../../core/logger'
import type { AiService } from './index'
import {
  buildDraftPrompt,
  buildExplainPrompt,
  cleanExplainReply,
  DRAFT_SYSTEM,
  EXPLAIN_SYSTEM,
  parseDraftReply,
  unverifiedNumbers
} from './plan-prompt'

export interface PlanAiDeps {
  ai: Pick<AiService, 'status' | 'request'>
  /** Фінплани (main/domains/finance/plans): the assumptions and the engine's context. */
  plans: { settings(): PlanSettings; context(): PlanContext }
  now?: () => number
}

interface Pending {
  kind: 'draft' | 'explain'
  system: string
  prompt: string
  at: number
  month: string
  base: Currency
  /** Where it was going when shown: another provider, address or model makes the shown request stale. */
  target: string
  /** On its way: a second «Надіслати» of the same request doesn't send it twice. */
  sending: boolean
}

/** Where a request goes, as the preview told the person. */
const targetOf = (s: AiStatus): string =>
  JSON.stringify([s.settings.preset, s.baseUrl, s.model, s.local])
const STALE = 'Запит застарів — відкрийте його ще раз, щоб побачити, що буде надіслано'

/** A shown request may be sent within this time; later the person looks at it again. */
const PREVIEW_TTL = 15 * 60_000
const SETTINGS_HINT = 'Налаштування → Штучний інтелект'

export class PlanAiService {
  /** One shown request per feature: a new preview replaces the previous one. */
  private readonly pending = new Map<string, Pending>()
  private readonly now: () => number

  constructor(private readonly deps: PlanAiDeps) {
    this.now = deps.now ?? clock
  }

  /** The request as the person will see it; checks that AI is on and set up, sends nothing. */
  private preview(
    kind: Pending['kind'],
    system: string,
    prompt: string,
    base: Currency
  ): PlanAiPreview {
    const status = this.deps.ai.status()
    if (!status.settings.enabled)
      throw new UserError(`Штучний інтелект вимкнено — увімкніть його в ${SETTINGS_HINT}`)
    if (!status.ready)
      throw new UserError(`${status.missing ?? 'Доналаштуйте провайдера'} — ${SETTINGS_HINT}`)
    for (const [id, p] of this.pending) if (p.kind === kind) this.pending.delete(id)
    const id = randomUUID()
    const at = this.now()
    this.pending.set(id, {
      kind,
      system,
      prompt,
      at,
      month: monthOf(at),
      base,
      target: targetOf(status),
      sending: false
    })
    const preset = aiPreset(status.settings.preset)
    return {
      id,
      provider: preset.short,
      privacy: status.local ? '' : preset.privacy,
      local: status.local,
      system,
      prompt
    }
  }

  previewDraft(input: unknown): PlanAiPreview {
    const { phrase } = planAiPhraseSchema.parse(input)
    const base = this.deps.plans.settings().baseCurrency
    const month = monthOf(this.now())
    return this.preview('draft', DRAFT_SYSTEM, buildDraftPrompt({ phrase, month, base }), base)
  }

  previewExplain(input: unknown): PlanAiPreview {
    const { planId } = planAiPlanSchema.parse(input)
    const ctx = this.deps.plans.context()
    const prompt = buildExplainPrompt(ctx, forecastPlans(ctx), planId)
    if (!prompt)
      throw new UserError(
        'Цей план зараз не порахований — спершу виправте те, що він просить, і тоді буде що пояснювати'
      )
    return this.preview('explain', EXPLAIN_SYSTEM, prompt, ctx.settings.baseCurrency)
  }

  /**
   * The shown request by its id: only one that is still fresh, of this feature and going where the preview said (a
   * provider switched since — say, from Ollama «нічого не йде в інтернет» to a cloud one — makes it stale).
   */
  private shown(input: unknown, kind: Pending['kind']): Pending {
    const { id } = planAiSendSchema.parse(input)
    const p = this.pending.get(id)
    if (p?.sending) throw new UserError('Цей запит уже надсилається — дочекайтеся відповіді')
    if (
      !p ||
      p.kind !== kind ||
      this.now() - p.at > PREVIEW_TTL ||
      p.target !== targetOf(this.deps.ai.status())
    ) {
      if (p) this.pending.delete(id)
      throw new UserError(STALE)
    }
    return p
  }

  private async send(
    id: string,
    p: Pending,
    opts: { maxTokens: number; effort: 'low' | 'medium' }
  ): Promise<string> {
    // No record text consent here: the person has just read this very request and pressed «Надіслати».
    p.sending = true
    let reply: Awaited<ReturnType<PlanAiDeps['ai']['request']>>
    try {
      reply = await this.deps.ai.request(
        { system: p.system, prompt: p.prompt, ...opts },
        // The shown request's id is its key: closing the window stops this request only.
        { recordText: false, key: id }
      )
    } catch (e) {
      // Failed: «Надіслати ще раз» may send it again.
      p.sending = false
      throw e
    }
    this.pending.delete(id)
    log.info(`[ai] plan ${p.kind}: sent ${p.prompt.length} chars, got ${reply.text.length}`)
    return reply.text
  }

  async draft(input: unknown): Promise<PlanDraftResult> {
    const { id } = planAiSendSchema.parse(input)
    const p = this.shown(input, 'draft')
    const text = await this.send(id, p, { maxTokens: 2048, effort: 'low' })
    const result = parseDraftReply(text, { month: p.month, base: p.base })
    if (!result.ok) log.warn('[ai] plan draft: the answer is not a valid plan')
    return result
  }

  async explain(input: unknown): Promise<PlanExplainResult> {
    const { id } = planAiSendSchema.parse(input)
    const p = this.shown(input, 'explain')
    const text = cleanExplainReply(await this.send(id, p, { maxTokens: 4096, effort: 'medium' }))
    if (!text) return { ok: false, error: 'ШІ повернув порожню відповідь — спробуйте ще раз' }
    return { ok: true, text, unverified: unverifiedNumbers(text, p.prompt) }
  }

  api(): PlanAiApi {
    return {
      previewDraft: async (input) => this.previewDraft(input),
      previewExplain: async (input) => this.previewExplain(input),
      draft: (input) => this.draft(input),
      explain: (input) => this.explain(input)
    }
  }
}
