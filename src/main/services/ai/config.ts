import {
  aiConfigPatchSchema,
  aiKeySchema,
  aiPreset,
  aiSettingsSchema,
  insecureAiAddress,
  INSECURE_AI_ADDRESS,
  isLocalUrl,
  type AiConfigPatch,
  type AiProtocol,
  type AiSettings,
  type AiMonthUsage,
  type AiPresetId,
  type AiPriceStatus,
  type AiStatus,
  type AiUsage,
  typicalPrice
} from '@shared/domain/ai'
import type { EntityRef, Tag, TagWithUsage } from '@shared/domain/common'
import { dayKey, now as clock, UserError } from '../../core/util'
import type { AiAdapter, AiConnection } from './adapter'
import { effectivePrice, monthOf, monthsStatus } from './usage'

/** The slice of ConfigStore the service needs (ConfigStore implements it). */
export interface AiStore {
  readonly aiSettings: AiSettings
  updateAiSettings(next: AiSettings): void
  aiUsage: AiUsage
  /** This month and the previous one: requests, tokens, approximate cost. */
  aiMonths: AiMonthUsage[]
  secret(key: string): string | null
  setSecret(key: string, value: string | null): void
}

/** SecretBox: the OS keychain (safeStorage / DPAPI). */
export interface AiSecrets {
  encrypt(plain: string): string
  decrypt(stored: string): string
}

/** Records and tags, read through the EntityRegistry (container wires it). */
export interface AiRecords {
  /** The text search indexes for a live record; null when it's gone or in the trash. */
  text(ref: EntityRef): { title: string; body: string } | null
  tagsOf(ref: EntityRef): Tag[]
  allTags(): TagWithUsage[]
}

export interface AiDeps {
  store: AiStore
  secrets: AiSecrets
  records: AiRecords
  adapters: Record<AiProtocol, AiAdapter>
  now?: () => number
}

/** Cloud answers in seconds; a local model may first spend a minute loading into memory. */
export const TIMEOUT = { cloud: 30_000, local: 120_000 }

/** Not chat models in a provider's list (OpenAI, Groq, Mistral list embeddings, speech, images, moderation too). */
export const NOT_CHAT_MODEL =
  /embed|whisper|tts|speech|transcri|dall-e|image|moderation|audio|realtime|rerank|guard/i

export const SETTINGS_HINT = 'Налаштування → Штучний інтелект'

const keyName = (preset: string): string => `ai:${preset}`

/** Presets, keys, usage and the connection a request goes through. */
export abstract class AiConfig {
  /** Requests on their way, each with the key its feature gave it (null — a request without one). */
  protected readonly inflight = new Map<AbortController, string | null>()
  protected readonly now: () => number

  constructor(protected readonly deps: AiDeps) {
    this.now = deps.now ?? clock
  }

  protected get settings(): AiSettings {
    return this.deps.store.aiSettings
  }

  /** The saved key of a preset; throws a plain reason when it can't be decrypted on this computer. */
  private key(preset: string): string | null {
    const stored = this.deps.store.secret(keyName(preset))
    return stored ? this.deps.secrets.decrypt(stored) : null
  }

  protected usage(): AiUsage {
    const today = dayKey(this.now())
    const u = this.deps.store.aiUsage
    return u.day === today ? u : { day: today, requests: 0, inputTokens: 0, outputTokens: 0 }
  }

  /** The price per 1M tokens a request to this model is counted with, and where it comes from. */
  protected price(opts: {
    preset: AiPresetId
    model: string
    local: boolean
    /** The model the settings show (false — the preset's spare one: the person's price isn't for it). */
    own?: boolean
  }): AiPriceStatus {
    const custom = opts.own === false ? null : this.settings.price
    const typical = opts.local ? null : typicalPrice(opts.preset, opts.model)
    return {
      ...effectivePrice({ local: opts.local, custom, typical }),
      custom,
      typical,
      free: opts.local
    }
  }

  /** Where and how to send, or the first thing still missing (in Ukrainian). */
  private resolve(s: AiSettings): {
    conn: AiConnection | null
    missing: string | null
    keyHint: string | null
  } {
    const preset = aiPreset(s.preset)
    const baseUrl = preset.id === 'custom' ? s.baseUrl : preset.baseUrl
    const local = preset.local || (preset.id === 'custom' && isLocalUrl(baseUrl))
    let apiKey: string | null = null
    let keyProblem: string | null = null
    try {
      apiKey = this.key(preset.id)
    } catch (e) {
      keyProblem = (e as Error).message
    }
    const keyHint = apiKey ? (apiKey.length >= 8 ? apiKey.slice(-4) : '') : null
    const model = s.model || preset.model
    const missing = keyProblem
      ? 'Ключ зашифровано на іншому комп’ютері — вставте його знову'
      : !baseUrl
        ? 'Вкажіть адресу сервісу'
        : preset.id === 'custom' && insecureAiAddress(baseUrl)
          ? INSECURE_AI_ADDRESS
          : preset.needsKey && !apiKey
            ? `Додайте ключ ${preset.short}`
            : !model && !local
              ? 'Вкажіть модель'
              : null
    return { conn: missing ? null : { preset, baseUrl, apiKey, model, local }, missing, keyHint }
  }

  status(): AiStatus {
    const s = this.settings
    const { conn, missing, keyHint } = this.resolve(s)
    const preset = aiPreset(s.preset)
    const local = conn?.local ?? (preset.local || (preset.id === 'custom' && isLocalUrl(s.baseUrl)))
    const usage = this.usage()
    const model = s.model || preset.model
    // consented is internal: it's given in the warning, not on the settings screen.
    const { consented, ...settings } = s
    return {
      settings,
      baseUrl: preset.id === 'custom' ? s.baseUrl : preset.baseUrl,
      model,
      local,
      keyHint,
      missing,
      ready: s.enabled && !missing,
      consented: local || consented.includes(s.preset),
      usage: {
        requests: usage.requests,
        inputTokens: usage.inputTokens,
        outputTokens: usage.outputTokens,
        limit: s.dailyLimit
      },
      ...monthsStatus(this.deps.store.aiMonths, monthOf(dayKey(this.now()))),
      price: this.price({ preset: s.preset, model, local })
    }
  }

  setConfig(patch: AiConfigPatch): AiStatus {
    const data = aiConfigPatchSchema.parse(patch)
    const current = this.settings
    const next = aiSettingsSchema.parse({ ...current, ...data })
    // Another provider's model name would only fail: the new one starts from its recommended model.
    if (data.preset && data.preset !== current.preset && data.model === undefined) next.model = ''
    // A price belongs to a model: another one starts from its typical price (or none).
    const otherModel =
      next.preset !== current.preset ||
      next.model !== current.model ||
      next.baseUrl !== current.baseUrl
    if (otherModel && data.price === undefined) next.price = null
    // The key and the consent were given to that server: another address starts without them (a typo or a
    // pasted address must not receive them silently).
    if (current.baseUrl && next.baseUrl !== current.baseUrl) {
      this.deps.store.setSecret(keyName('custom'), null)
      next.consented = next.consented.filter((p) => p !== 'custom')
    }
    if (
      (current.enabled && !next.enabled) ||
      next.preset !== current.preset ||
      next.baseUrl !== current.baseUrl ||
      next.model !== current.model
    )
      this.cancelAll()
    this.deps.store.updateAiSettings(next)
    return this.status()
  }

  /** Saves the key of the chosen provider (each provider keeps its own). */
  setKey(args: { key: string }): AiStatus {
    const key = aiKeySchema.parse(args).key.replace(/^Bearer\s+/i, '')
    if (/\s/.test(key)) throw new UserError('У ключі не може бути пробілів — скопіюйте його ще раз')
    this.cancelAll()
    this.deps.store.setSecret(keyName(this.settings.preset), this.deps.secrets.encrypt(key))
    return this.status()
  }

  clearKey(): AiStatus {
    this.cancelAll()
    this.deps.store.setSecret(keyName(this.settings.preset), null)
    return this.status()
  }

  /** Aborts every request in flight: AI switched off, or the provider, its address, model or key changed under them. */
  protected cancelAll(): void {
    for (const c of this.inflight.keys()) c.abort()
    this.inflight.clear()
  }

  /**
   * Aborts only the requests started with this key (the chat's «Зупинити», a closed plan window or record) — the
   * other features' requests go on. Without a key — only the requests started without one.
   */
  cancel(key: string | null = null): void {
    for (const [c, k] of this.inflight) {
      if (k !== key) continue
      c.abort()
      this.inflight.delete(c)
    }
  }

  protected connection(): AiConnection {
    const { conn, missing } = this.resolve(this.settings)
    if (!conn) throw new UserError(`${missing} — ${SETTINGS_HINT}`)
    return conn
  }
}
