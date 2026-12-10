import { UserError } from '../../core/util'
import { log } from '../../core/logger'
import {
  joinUrl,
  tokenCount,
  type AiAdapter,
  type AiConnection,
  type AiHttp,
  type AiReply,
  type AiRequest
} from './adapter'

/** Messages API version sent in `anthropic-version` (raw HTTP: Vault ships no SDK). */
export const ANTHROPIC_VERSION = '2026-10-21'

interface MessagesResponse {
  model?: string
  content?: { type: string; text?: string }[]
  stop_reason?: string | null
  usage?: {
    input_tokens?: number
    output_tokens?: number
    cache_creation_input_tokens?: number | null
    cache_read_input_tokens?: number | null
  }
}

/**
 * `output_config.effort` is accepted by Claude 5 models and Opus/Sonnet 4.6+; older ones (Haiku 4.5…) answer
 * it with a 400, so a model typed by hand gets no effort at all.
 */
export function supportsEffort(model: string): boolean {
  const m = /^claude-(opus|sonnet|haiku|fable|mythos)-(\d+)(?:-(\d+))?/.exec(model)
  if (!m) return false
  const major = Number(m[2])
  return (
    major >= 5 || (major === 4 && (m[1] === 'opus' || m[1] === 'sonnet') && Number(m[3] ?? 0) >= 6)
  )
}

/**
 * Token counts of an answer, each checked as `tokenCount` does; null — none sent (then they are estimated). Cached
 * input is input too: the counter shows everything that was sent.
 */
export function messagesUsage(
  usage: MessagesResponse['usage'] | null | undefined
): { input: number; output: number } | null {
  const input = tokenCount(usage?.input_tokens)
  const output = tokenCount(usage?.output_tokens)
  if (input === undefined && output === undefined) return null
  const cached =
    (tokenCount(usage?.cache_creation_input_tokens) ?? 0) +
    (tokenCount(usage?.cache_read_input_tokens) ?? 0)
  return { input: (input ?? 0) + cached, output: output ?? 0 }
}

/** Anthropic Messages API: `POST /v1/messages` with `x-api-key` and `anthropic-version`. */
export class AnthropicAdapter implements AiAdapter {
  constructor(private readonly http: AiHttp) {}

  async complete(conn: AiConnection, req: AiRequest): Promise<AiReply> {
    const body = {
      model: conn.model,
      max_tokens: req.maxTokens,
      system: req.system,
      messages: [
        ...(req.history ?? []).map((t) => ({ role: t.role, content: t.text })),
        { role: 'user', content: req.prompt }
      ],
      ...(req.effort && supportsEffort(conn.model) ? { output_config: { effort: req.effort } } : {})
    }
    const data = await this.http.json<MessagesResponse>(
      conn,
      joinUrl(conn.baseUrl, 'v1/messages'),
      {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          'x-api-key': conn.apiKey ?? '',
          'anthropic-version': ANTHROPIC_VERSION
        },
        body: JSON.stringify(body)
      },
      req
    )
    // Thinking blocks come first on Claude 5 models; only the text blocks are the answer.
    const text = (data.content ?? [])
      .filter((b) => b.type === 'text' && typeof b.text === 'string')
      .map((b) => b.text)
      .join('')
    if (data.stop_reason === 'refusal')
      throw new UserError('Claude відмовився відповідати на цей запит')
    if (!text.trim()) {
      log.warn(`[ai] anthropic: empty answer, stop_reason=${data.stop_reason}`)
      throw new UserError('Claude повернув порожню відповідь — спробуйте ще раз')
    }
    const usage = messagesUsage(data.usage)
    return {
      text,
      model: data.model ?? conn.model,
      inputTokens: usage?.input ?? 0,
      outputTokens: usage?.output ?? 0,
      ...(usage ? {} : { noUsage: true })
    }
  }

  /** `GET /v1/models`: the models this key can use («Модель» in the settings). */
  async models(
    conn: AiConnection,
    req: Pick<AiRequest, 'timeoutMs' | 'signal'>
  ): Promise<string[]> {
    const data = await this.http.json<{ data?: { id?: unknown }[] }>(
      conn,
      joinUrl(conn.baseUrl, 'v1/models?limit=1000'),
      {
        method: 'GET',
        headers: { 'x-api-key': conn.apiKey ?? '', 'anthropic-version': ANTHROPIC_VERSION }
      },
      req
    )
    return (data.data ?? [])
      .map((m) => m.id)
      .filter((id): id is string => typeof id === 'string' && !!id)
  }
}
