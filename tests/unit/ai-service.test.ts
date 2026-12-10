/** AiService: settings, key masking, daily limit, consent before a cloud request; config.json compatibility. */
import { describe, expect, it, vi } from 'vitest'
import { mkdtempSync, writeFileSync } from 'fs'
import { tmpdir } from 'os'
import { join } from 'path'
import {
  AI_PRESETS,
  aiConfigPatchSchema,
  aiSettingsSchema,
  DEFAULT_AI_SETTINGS,
  isLocalUrl,
  type AiSettings,
  type AiMonthUsage,
  type AiUsage
} from '@shared/domain/ai'
import { AiService, type AiStore } from '@main/services/ai'
import { AiCancelledError, AiOverloadedError, AiAdapter, AiReply } from '@main/services/ai/adapter'
import { ConfigStore } from '@main/core/config-store'
import {
  addRequest,
  ESTIMATE_CHARS_PER_TOKEN,
  monthsStatus,
  previousMonth,
  requestCost,
  requestTokens
} from '@main/services/ai/usage'
import { UserError } from '@main/core/util'

vi.mock('electron', async () => (await import('./support/electron-mock')).electronMock)
vi.mock('@main/core/logger', async () => (await import('./support/electron-mock')).loggerMock)

class MemoryStore implements AiStore {
  aiSettings: AiSettings = structuredClone(DEFAULT_AI_SETTINGS)
  aiUsage: AiUsage = { day: '', requests: 0, inputTokens: 0, outputTokens: 0 }
  aiMonths: AiMonthUsage[] = []
  secrets: Record<string, string> = {}
  updateAiSettings(next: AiSettings): void {
    this.aiSettings = aiSettingsSchema.parse(next)
  }
  secret(key: string): string | null {
    return this.secrets[key] ?? null
  }
  setSecret(key: string, value: string | null): void {
    if (value) this.secrets[key] = value
    else delete this.secrets[key]
  }
}

const secrets = {
  encrypt: (s: string) => `enc:${s}`,
  decrypt: (s: string) => s.replace(/^enc:/, '')
}

function setup(
  reply: Partial<AiReply> = {},
  models: string[] = ['loaded-model'],
  now: () => number = () => new Date(2026, 10, 25, 12).getTime()
): {
  ai: AiService
  store: MemoryStore
  complete: ReturnType<typeof vi.fn<AiAdapter['complete']>>
} {
  const store = new MemoryStore()
  const complete = vi.fn<AiAdapter['complete']>(async () => ({
    text: '{"tags":["react","Нова"]}',
    model: 'm',
    inputTokens: 10,
    outputTokens: 2,
    ...reply
  }))
  const adapter: AiAdapter = { complete, models: vi.fn(async () => models) }
  const ai = new AiService({
    store,
    secrets,
    adapters: { anthropic: adapter, openai: adapter },
    records: {
      text: (ref) => (ref.id === 'gone' ? null : { title: 'Хуки React', body: 'useEffect' }),
      tagsOf: () => [],
      allTags: () => [{ id: 't1', name: 'React', color: null, createdAt: 0, usage: 3 }]
    },
    now
  })
  return { ai, store, complete }
}

const reason = async (p: Promise<unknown>): Promise<string> => {
  const e = await p.then(
    () => null,
    (err: unknown) => err
  )
  expect(e).toBeInstanceOf(UserError)
  return (e as Error).message
}

describe('AI settings schema', () => {
  it('off by default, Gemini first, every preset is well-formed', () => {
    expect(DEFAULT_AI_SETTINGS).toEqual({
      enabled: false,
      preset: 'gemini',
      baseUrl: '',
      model: '',
      dailyLimit: 100,
      consented: [],
      price: null,
      smartSearch: true
    })
    for (const p of AI_PRESETS) {
      if (p.id === 'custom') expect(p.baseUrl).toBe('')
      else expect(p.baseUrl).toMatch(p.local ? /^http:\/\/localhost:\d+\/v1$/ : /^https:\/\//)
      if (p.needsKey) expect(p.keyUrl).toMatch(/^https:\/\//)
      expect(p.cost).toBeTruthy()
      expect(p.privacy || p.id === 'custom').toBeTruthy()
    }
  })

  it('a patch touches only its own fields (patchOf: no defaults inside)', () => {
    expect(aiConfigPatchSchema.parse({ model: 'x' })).toEqual({ model: 'x' })
    expect(() => aiConfigPatchSchema.parse({ baseUrl: 'ftp://x' })).toThrow()
    expect(() => aiConfigPatchSchema.parse({ dailyLimit: 0 })).toThrow()
  })

  it('knows addresses on this computer', () => {
    expect(isLocalUrl('http://localhost:8080/v1')).toBe(true)
    expect(isLocalUrl('http://127.0.0.1:9/v1')).toBe(true)
    expect(isLocalUrl('https://api.example.com/v1')).toBe(false)
    expect(isLocalUrl('not a url')).toBe(false)
  })

  it('an older config.json without the section reads as the defaults; a bad value resets only itself', () => {
    const dir = mkdtempSync(join(tmpdir(), 'vault-ai-'))
    const old = join(dir, 'old.json')
    writeFileSync(old, JSON.stringify({ settings: { userName: 'Олена' } }))
    expect(new ConfigStore(old).aiSettings).toEqual(DEFAULT_AI_SETTINGS)
    const bad = join(dir, 'bad.json')
    writeFileSync(bad, JSON.stringify({ ai: { enabled: true, preset: 'nope', dailyLimit: 20 } }))
    const cfg = new ConfigStore(bad)
    expect(cfg.aiSettings).toMatchObject({ enabled: true, preset: 'gemini', dailyLimit: 20 })
    expect(cfg.settings.userName).toBe('')
  })
})

describe('AiService', () => {
  it('«Модель» lists the chat models only, sorted, and counts no request', async () => {
    const { ai } = setup({}, ['whisper-1', 'gpt-b', 'text-embedding-3', 'gpt-a', 'gpt-a'])
    ai.setConfig({ preset: 'ollama' })
    expect(await ai.models()).toEqual(['gpt-a', 'gpt-b'])
    expect(ai.status().usage.requests).toBe(0)
  })

  it('the key never reaches the status — only its last four characters', async () => {
    const { ai } = setup()
    expect(ai.status().missing).toBe('Додайте ключ Google Gemini')
    const status = ai.setKey({ key: '  AIzaSyTEST1a2b ' })
    expect(status.keyHint).toBe('1a2b')
    expect(JSON.stringify(status)).not.toContain('AIzaSyTEST')
    expect(status.ready).toBe(false) // still switched off
    expect(ai.setConfig({ enabled: true }).ready).toBe(true)
    expect(ai.clearKey().keyHint).toBeNull()
  })

  it('each provider keeps its own key; a new provider starts from its recommended model', () => {
    const { ai } = setup()
    ai.setKey({ key: 'gemini-key-0001' })
    ai.setConfig({ model: 'gemini-3.5-flash-lite' })
    const groq = ai.setConfig({ preset: 'groq' })
    expect(groq.keyHint).toBeNull()
    expect(groq.model).toBe('openai/gpt-oss-20b')
    expect(ai.setConfig({ preset: 'gemini' }).keyHint).toBe('0001')
  })

  it('local providers need no key and no consent', async () => {
    const { ai, complete } = setup()
    const status = ai.setConfig({ enabled: true, preset: 'ollama' })
    expect(status).toMatchObject({ ready: true, local: true, consented: true, missing: null })
    await expect(ai.suggestTags({ ref: { type: 'idea', id: 'i1' } })).resolves.toHaveLength(2)
    expect(complete.mock.calls[0][0]).toMatchObject({
      apiKey: null,
      baseUrl: 'http://localhost:11434/v1'
    })
  })

  it('LM Studio without a model takes the one it has loaded', async () => {
    const { ai, complete } = setup()
    ai.setConfig({ preset: 'lmstudio' })
    await ai.test()
    expect(complete.mock.calls[0][0]).toMatchObject({ model: 'loaded-model' })
  })

  it('a cloud provider asks once before the record text goes to it', async () => {
    const { ai, complete } = setup()
    ai.setKey({ key: 'gemini-key-0001' })
    ai.setConfig({ enabled: true })
    expect(ai.status().consented).toBe(false)
    expect(await reason(ai.suggestTags({ ref: { type: 'idea', id: 'i1' } }))).toBe(
      'Спершу підтвердьте, що текст запису можна надіслати Google Gemini'
    )
    expect(complete).not.toHaveBeenCalled()
    const chips = await ai.suggestTags({ ref: { type: 'idea', id: 'i1' }, consent: true })
    expect(chips).toEqual([
      { name: 'React', tagId: 't1', color: null },
      { name: 'Нова', tagId: null, color: null }
    ])
    expect(ai.status().consented).toBe(true)
    await ai.suggestTags({ ref: { type: 'idea', id: 'i1' } })
    expect(complete).toHaveBeenCalledTimes(2)
  })

  it('counts today’s requests and tokens and stops at the daily limit', async () => {
    const { ai, store } = setup()
    ai.setConfig({ preset: 'ollama', enabled: true, dailyLimit: 2 })
    await ai.test()
    await ai.test()
    expect(ai.status().usage).toEqual({ requests: 2, inputTokens: 20, outputTokens: 4, limit: 2 })
    expect(await reason(ai.test())).toMatch(/^Денний ліміт вичерпано: 2 з 2 запитів/)
    // A new day starts from zero.
    store.aiUsage = { ...store.aiUsage, day: '2026-11-24' }
    expect(ai.status().usage.requests).toBe(0)
  })

  it('switched off, an empty record, a missing record — plain reasons', async () => {
    const { ai } = setup()
    ai.setConfig({ preset: 'ollama' })
    expect(await reason(ai.suggestTags({ ref: { type: 'idea', id: 'i1' } }))).toMatch(
      /^Штучний інтелект вимкнено/
    )
    ai.setConfig({ enabled: true })
    await expect(ai.suggestTags({ ref: { type: 'idea', id: 'gone' } })).rejects.toThrow(
      /запис не знайдено/
    )
  })

  it('«Своя адреса» needs an address; localhost counts as local', () => {
    const { ai } = setup()
    expect(ai.setConfig({ preset: 'custom' }).missing).toBe('Вкажіть адресу сервісу')
    expect(ai.setConfig({ baseUrl: 'https://llm.example.com/v1' }).missing).toBe('Вкажіть модель')
    const local = ai.setConfig({ baseUrl: 'http://127.0.0.1:8080/v1' })
    expect(local).toMatchObject({ missing: null, local: true })
  })

  it('«Своя адреса» over plain http only on this computer', () => {
    const { ai, store } = setup()
    expect(() => aiConfigPatchSchema.parse({ baseUrl: 'http://llm.example.com/v1' })).toThrow(
      /лише https/
    )
    expect(aiConfigPatchSchema.parse({ baseUrl: 'http://localhost:8080/v1' })).toBeTruthy()
    // An address saved before the rule still reads, but nothing is sent there.
    store.aiSettings = { ...store.aiSettings, preset: 'custom', baseUrl: 'http://10.0.0.5/v1' }
    expect(ai.status()).toMatchObject({ ready: false, missing: expect.stringMatching(/https/) })
  })

  it('another address of «Своя адреса» clears its key and consent', async () => {
    const { ai, store } = setup()
    ai.setConfig({ preset: 'custom', baseUrl: 'https://llm.example.com/v1', model: 'm' })
    ai.setKey({ key: 'sk-custom-0001' })
    ai.setConfig({ enabled: true })
    await ai.suggestTags({ ref: { type: 'idea', id: 'i1' }, consent: true })
    expect(store.aiSettings.consented).toContain('custom')
    // The same address again changes nothing.
    ai.setConfig({ baseUrl: 'https://llm.example.com/v1' })
    expect(ai.status().keyHint).toBe('0001')
    const moved = ai.setConfig({ baseUrl: 'https://other.example.net/v1' })
    expect(moved.keyHint).toBeNull()
    expect(moved.consented).toBe(false)
    expect(store.secrets['ai:custom']).toBeFalsy()
  })

  it('a key with spaces inside is refused; «Bearer » is stripped', () => {
    const { ai, store } = setup()
    expect(() => ai.setKey({ key: 'two words' })).toThrow(UserError)
    ai.setKey({ key: 'Bearer sk-abcdef12' })
    expect(store.secrets['ai:gemini']).toBe('enc:sk-abcdef12')
  })
})

describe('overloaded provider', () => {
  it('tries the preset spare model once while the model field is empty', async () => {
    const { ai, complete } = setup()
    ai.setKey({ key: 'gemini-key-0001' })
    ai.setConfig({ enabled: true })
    complete.mockRejectedValueOnce(
      new AiOverloadedError('Google Gemini зараз перевантажений — спробуйте за хвилину')
    )
    await ai.test()
    expect(complete.mock.calls.map(([c]) => c.model)).toEqual([
      'gemini-3.5-flash-lite',
      'gemini-3.1-flash-lite'
    ])
  })

  it('never swaps a model the person chose', async () => {
    const { ai, complete } = setup()
    ai.setKey({ key: 'gemini-key-0001' })
    ai.setConfig({ enabled: true, model: 'gemini-3.8-flash' })
    complete.mockRejectedValueOnce(
      new AiOverloadedError('Google Gemini зараз перевантажений — спробуйте за хвилину')
    )
    expect(await reason(ai.test())).toBe(
      'Google Gemini зараз перевантажений — спробуйте за хвилину'
    )
    expect(complete).toHaveBeenCalledTimes(1)
  })
})

describe('cancelling a request', () => {
  /** A model that answers only when told to, and stops when its request is aborted. */
  function waiting(): {
    ai: AiService
    calls: { signal: AbortSignal; reply: () => void }[]
  } {
    const { ai, complete } = setup()
    const calls: { signal: AbortSignal; reply: () => void }[] = []
    complete.mockImplementation(
      (_conn, req) =>
        new Promise<AiReply>((resolve, reject) => {
          const reply = (): void =>
            resolve({ text: '{"tags":["react"]}', model: 'm', inputTokens: 1, outputTokens: 1 })
          req.signal?.addEventListener('abort', () => reject(new UserError('Запит скасовано')))
          calls.push({ signal: req.signal as AbortSignal, reply })
        })
    )
    ai.setConfig({ enabled: true, preset: 'ollama' })
    return { ai, calls }
  }

  it('stops only the request with its key — two features run side by side', async () => {
    const { ai, calls } = waiting()
    const chat = ai.request(
      { system: 's', prompt: 'чат', maxTokens: 16 },
      { recordText: false, key: 'chat-1' }
    )
    const tags = ai.suggestTags({ ref: { type: 'idea', id: 'i1' }, key: 'tags-1' })
    await vi.waitFor(() => expect(calls).toHaveLength(2))
    await ai.api().cancel({ key: 'chat-1' })
    await expect(chat).rejects.toThrow('Запит скасовано')
    expect(calls[1].signal.aborted).toBe(false)
    calls[1].reply()
    await expect(tags).resolves.toHaveLength(1)
  })

  it('without a key stops only the requests started without one', async () => {
    const { ai, calls } = waiting()
    const keyed = ai.request(
      { system: 's', prompt: 'план', maxTokens: 16 },
      { recordText: false, key: 'plan-1' }
    )
    const bare = ai.request({ system: 's', prompt: 'старий', maxTokens: 16 }, { recordText: false })
    await vi.waitFor(() => expect(calls).toHaveLength(2))
    await ai.api().cancel()
    await expect(bare).rejects.toThrow('Запит скасовано')
    expect(calls[0].signal.aborted).toBe(false)
    calls[0].reply()
    await expect(keyed).resolves.toMatchObject({ model: 'm' })
  })

  it('another provider stops every request; a malformed key is refused', async () => {
    const { ai, calls } = waiting()
    const a = ai.request(
      { system: 's', prompt: 'a', maxTokens: 16 },
      { recordText: false, key: 'a' }
    )
    const b = ai.request({ system: 's', prompt: 'b', maxTokens: 16 }, { recordText: false })
    await vi.waitFor(() => expect(calls).toHaveLength(2))
    ai.setConfig({ preset: 'lmstudio' })
    await expect(a).rejects.toThrow('Запит скасовано')
    await expect(b).rejects.toThrow('Запит скасовано')
    await expect(ai.api().cancel({ key: 'two words' })).rejects.toThrow()
  })

  it('a new key or AI switched off stops every request; a limit change does not', async () => {
    const { ai, calls } = waiting()
    const ask = (key: string): Promise<AiReply> =>
      ai.request({ system: 's', prompt: key, maxTokens: 16 }, { recordText: false, key })
    const first = ask('k1')
    await vi.waitFor(() => expect(calls).toHaveLength(1))
    ai.setConfig({ dailyLimit: 50 })
    expect(calls[0].signal.aborted).toBe(false)
    ai.setKey({ key: 'new-key-0001' })
    await expect(first).rejects.toThrow('Запит скасовано')
    const second = ask('k2')
    await vi.waitFor(() => expect(calls).toHaveLength(2))
    ai.setConfig({ enabled: false })
    await expect(second).rejects.toThrow('Запит скасовано')
  })
})

describe('approximate cost («Цього місяця»)', () => {
  const tokens = { input: 2000, output: 1000, estimated: false }

  it('a request costs tokens × the price per 1M; an empty part counts as nothing, no price — no sum', () => {
    expect(requestCost(tokens, { input: 0.1, output: 0.5 })).toBeCloseTo(0.0007, 10)
    expect(requestCost(tokens, { input: 2, output: null })).toBeCloseTo(0.004, 10)
    expect(requestCost(tokens, { input: null, output: null })).toBeNull()
    expect(requestCost(tokens, null)).toBeNull()
  })

  it('without the provider’s count the tokens are estimated from the text', () => {
    const req = { system: 'abc', prompt: 'defgh', history: [{ role: 'user' as const, text: 'ij' }] }
    const reply = { text: 'OK!', model: 'm', inputTokens: 0, outputTokens: 0, noUsage: true }
    expect(requestTokens(req, reply)).toEqual({
      input: Math.ceil(10 / ESTIMATE_CHARS_PER_TOKEN),
      output: 1,
      estimated: true
    })
    expect(requestTokens(req, { ...reply, noUsage: undefined, inputTokens: 7 })).toEqual({
      input: 7,
      output: 0,
      estimated: false
    })
    // A bad count never reaches config.json (a NaN would drop the whole month on the next read).
    expect(
      requestTokens(req, { ...reply, noUsage: undefined, inputTokens: NaN, outputTokens: -2 })
    ).toEqual({ input: 0, output: 0, estimated: false })
    expect(
      requestCost({ input: 1, output: 1 }, { input: Number.POSITIVE_INFINITY, output: 0 })
    ).toBeNull()
  })

  it('keeps this month and the previous one; a new month starts from zero', () => {
    expect(previousMonth('2026-01')).toBe('2025-12')
    expect(previousMonth('2026-12')).toBe('2026-11')
    let months = addRequest([], '2026-11', tokens, 0.5)
    months = addRequest(months, '2026-11', { ...tokens, estimated: true }, null)
    expect(months).toEqual([
      {
        month: '2026-11',
        requests: 2,
        inputTokens: 4000,
        outputTokens: 2000,
        estimated: 1,
        cost: 0.5,
        priced: 1,
        unpriced: 1
      }
    ])
    months = addRequest(months, '2026-12', tokens, 0.25)
    expect(months.map((m) => m.month)).toEqual(['2026-12', '2026-11'])
    expect(monthsStatus(months, '2026-12').previousMonth?.requests).toBe(2)
    // February: November is dropped, December is the previous month.
    months = addRequest(months, '2027-01', tokens, 0)
    expect(months.map((m) => m.month)).toEqual(['2027-01', '2026-12'])
    const later = monthsStatus(months, '2027-03')
    expect(later.month).toMatchObject({ month: '2027-03', requests: 0, cost: 0 })
    expect(later.previousMonth).toBeNull()
  })

  it('the service counts with the typical price, the person’s own, none, or free on this computer', async () => {
    let at = new Date(2026, 10, 30, 23).getTime()
    const { ai, store } = setup({ inputTokens: 2000, outputTokens: 1000 }, [], () => at)
    // Claude Haiku 5.5: the typical price from Anthropic’s page.
    ai.setConfig({ preset: 'anthropic', enabled: true })
    ai.setKey({ key: 'sk-ant-test-0001' })
    expect(ai.status().price).toMatchObject({ input: 0.1, output: 0.5, custom: null, free: false })
    await ai.test()
    expect(ai.status().month).toMatchObject({ month: '2026-11', requests: 1, priced: 1 })
    expect(ai.status().month.cost).toBeCloseTo(0.0007, 10)
    // OpenAI: no typical price known — counted as a request without a price.
    ai.setConfig({ preset: 'openai' })
    ai.setKey({ key: 'sk-openai-test-01' })
    expect(ai.status().price).toMatchObject({ input: null, output: null, typical: null })
    await ai.test()
    expect(ai.status().month).toMatchObject({ requests: 2, priced: 1, unpriced: 1 })
    // The person’s own price; another model starts again from the typical one.
    ai.setConfig({ price: { input: 1, output: 4 } })
    expect(ai.status().price).toMatchObject({
      input: 1,
      output: 4,
      custom: { input: 1, output: 4 }
    })
    await ai.test()
    expect(ai.status().month.cost).toBeCloseTo(0.0007 + 0.006, 10)
    ai.setConfig({ model: 'gpt-other' })
    expect(ai.status().price.custom).toBeNull()
    // On this computer: free.
    ai.setConfig({ preset: 'ollama' })
    expect(ai.status().price).toMatchObject({ input: 0, output: 0, free: true })
    // December: a new month, November is the previous one.
    at = new Date(2026, 11, 1, 9).getTime()
    await ai.test()
    const s = ai.status()
    expect(s.month).toMatchObject({ month: '2026-12', requests: 1, priced: 1, cost: 0 })
    expect(s.previousMonth).toMatchObject({ month: '2026-11', requests: 3, unpriced: 1 })
    expect(store.aiMonths).toHaveLength(2)
  })

  it('the person’s price is for the chosen model: the spare one is counted with its typical price', async () => {
    const { ai, complete } = setup({ inputTokens: 2000, outputTokens: 1000 })
    ai.setConfig({ preset: 'anthropic', enabled: true, price: { input: 1, output: 1 } })
    ai.setKey({ key: 'sk-ant-test-0001' })
    complete.mockRejectedValueOnce(new AiOverloadedError('Claude зараз перевантажений'))
    await ai.test()
    expect(complete.mock.calls.at(-1)?.[0].model).toBe('claude-sonnet-5-5')
    // Sonnet 5.5: $2 / $10 per 1M, not the $1 / $1 set for Haiku.
    expect(ai.status().month.cost).toBeCloseTo(0.014, 10)
  })

  it('another provider, model or address starts from the typical price', () => {
    const { ai } = setup()
    ai.setConfig({ preset: 'anthropic', price: { input: 1, output: 2 } })
    expect(ai.status().price.custom).toEqual({ input: 1, output: 2 })
    ai.setConfig({ preset: 'openai' })
    expect(ai.status().price.custom).toBeNull()
    ai.setConfig({ price: { input: 3, output: null } })
    ai.setConfig({ model: 'gpt-other' })
    expect(ai.status().price.custom).toBeNull()
    ai.setConfig({
      preset: 'custom',
      baseUrl: 'http://localhost:9/v1',
      price: { input: 1, output: 1 }
    })
    ai.setConfig({ baseUrl: 'http://localhost:10/v1' })
    expect(ai.status().price.custom).toBeNull()
    // A price given with the change is kept.
    ai.setConfig({ preset: 'anthropic', price: { input: 5, output: 6 } })
    expect(ai.status().price.custom).toEqual({ input: 5, output: 6 })
  })

  it('a helper request never takes the last request of the day', async () => {
    const { ai, complete } = setup()
    ai.setConfig({ preset: 'ollama', enabled: true, dailyLimit: 2 })
    const req = { system: 's', prompt: 'p', maxTokens: 10 }
    await ai.request(req, { recordText: false })
    expect(await reason(ai.request(req, { recordText: false, helper: true }))).toBe(
      'Останній запит дня лишається для відповіді'
    )
    expect(complete).toHaveBeenCalledTimes(1)
    await ai.request(req, { recordText: false })
    expect(ai.status().usage.requests).toBe(2)
  })

  it('a feature’s own signal ends the request: nothing is counted', async () => {
    const { ai, complete } = setup()
    ai.setConfig({ preset: 'ollama', enabled: true })
    const req = { system: 's', prompt: 'p', maxTokens: 10 }
    const done = new AbortController()
    done.abort()
    await expect(
      ai.request(req, { recordText: false, signal: done.signal })
    ).rejects.toBeInstanceOf(AiCancelledError)
    expect(complete).not.toHaveBeenCalled()
    complete.mockImplementationOnce(
      (_conn, r) =>
        new Promise((_, reject) =>
          r.signal?.addEventListener('abort', () => reject(new AiCancelledError()))
        )
    )
    const deadline = new AbortController()
    const pending = ai.request(req, { recordText: false, signal: deadline.signal })
    deadline.abort()
    await expect(pending).rejects.toBeInstanceOf(AiCancelledError)
    expect(ai.status().usage.requests).toBe(0)
    expect(ai.status().month.requests).toBe(0)
  })

  it('config.json: an older file without the months, or a broken value, reads as none', () => {
    const dir = mkdtempSync(join(tmpdir(), 'vault-ai-months-'))
    const old = join(dir, 'old.json')
    writeFileSync(
      old,
      JSON.stringify({
        aiUsage: { day: '2026-11-25', requests: 1, inputTokens: 1, outputTokens: 1 }
      })
    )
    expect(new ConfigStore(old).aiMonths).toEqual([])
    const broken = join(dir, 'broken.json')
    writeFileSync(broken, JSON.stringify({ aiMonths: [{ month: 'листопад', requests: -1 }] }))
    expect(new ConfigStore(broken).aiMonths).toEqual([])
    const partial = join(dir, 'partial.json')
    writeFileSync(partial, JSON.stringify({ aiMonths: [{ month: '2026-11', requests: 3 }] }))
    expect(new ConfigStore(partial).aiMonths).toEqual([
      {
        month: '2026-11',
        requests: 3,
        inputTokens: 0,
        outputTokens: 0,
        estimated: 0,
        cost: 0,
        priced: 0,
        unpriced: 0
      }
    ])
  })
})
