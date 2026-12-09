/**
 * TelegramService end to end over a scripted transport (never the network): token checks, pairing, who may write,
 * what gets created, offsets, rate limit, 401 / 409 / network errors with backoff, and the token kept out of
 * status and logs.
 */
import { describe, expect, it, vi } from 'vitest'
import { TELEGRAM_FILE_MAX_BYTES, type TelegramStatus } from '@shared/domain/telegram'
import type { TelegramConfig } from '@main/core/config-shape'
import type { TgUpdate } from '@main/services/telegram/types'

const logged: unknown[][] = []
vi.mock('electron', async () => (await import('./support/electron-mock')).electronMock)
vi.mock('@main/core/logger', () => ({
  log: {
    info: (...a: unknown[]) => void logged.push(a),
    warn: (...a: unknown[]) => void logged.push(a),
    error: (...a: unknown[]) => void logged.push(a)
  }
}))

const { TelegramService } = await import('@main/services/telegram')
const { HELP, NOT_PAIRED, FOREIGN } = await import('@main/services/telegram/router')
const { CONFLICT, TOKEN_REVOKED, BACKOFF } = await import('@main/services/telegram/poller')
const { RATE_LIMIT } = await import('@main/services/telegram/intake')
const { NO_TELEGRAM } = await import('@main/core/config-shape')
const { TelegramNetworkError } = await import('@main/services/telegram/transport')
type Deps = ConstructorParameters<typeof TelegramService>[0]
type Transport = Deps['transport']
type Reply = Awaited<ReturnType<Transport['call']>>

const TOKEN = '123456789:AAHdqTcvCH1vGWJxfSeofSAs0K5PALDsaw'
const ME = 5551

/** What getUpdates answers next: updates, an HTTP error, or no answer at all. */
type Step = TgUpdate[] | { status: number; retryAfter?: number } | 'offline'

class ScriptedTransport implements Transport {
  readonly calls: { token: string; method: string; params: Record<string, unknown> }[] = []
  readonly sent: { chatId: number; text: string }[] = []
  steps: Step[] = []
  meStatus = 200
  file: { size?: number; bytes: Uint8Array<ArrayBuffer> } | null = null
  downloads = 0
  private drained: (() => void) | null = null

  /** Resolves when the script is used up: every update before has been handled. */
  untilDrained(): Promise<void> {
    return new Promise((r) => (this.drained = r))
  }

  async call(
    token: string,
    method: string,
    params: Record<string, unknown>,
    signal: AbortSignal
  ): Promise<Reply> {
    this.calls.push({ token, method, params })
    const ok = (result: unknown): Reply => ({ status: 200, body: { ok: true, result } })
    if (method === 'getMe')
      return this.meStatus === 200
        ? ok({ id: 1, is_bot: true, username: 'my_vault_bot' })
        : {
            status: this.meStatus,
            body: { ok: false, error_code: this.meStatus, description: 'Unauthorized' }
          }
    if (method === 'sendMessage') {
      this.sent.push({ chatId: params.chat_id as number, text: params.text as string })
      return ok({})
    }
    if (method === 'getFile')
      return ok({ file_id: 'f', file_size: this.file?.size, file_path: 'photos/file_1.jpg' })
    const step = this.steps.shift()
    if (step === undefined) {
      this.drained?.()
      return new Promise((resolve) =>
        signal.addEventListener('abort', () => resolve(ok([])), { once: true })
      )
    }
    if (step === 'offline')
      throw new TelegramNetworkError(`fetch failed for /bot${token}/getUpdates`)
    if (Array.isArray(step)) return ok(step)
    return {
      status: step.status,
      body: {
        ok: false,
        error_code: step.status,
        description: `Error ${step.status} at bot${token}`,
        parameters: step.retryAfter ? { retry_after: step.retryAfter } : undefined
      }
    }
  }

  async download(): Promise<Uint8Array<ArrayBuffer>> {
    this.downloads += 1
    return this.file!.bytes
  }
}

class MemoryStore {
  telegram: TelegramConfig = { ...NO_TELEGRAM }
  secrets: Record<string, string> = {}
  updateTelegram(patch: Partial<TelegramConfig>): TelegramConfig {
    this.telegram = { ...this.telegram, ...patch }
    return this.telegram
  }
  secret(key: string): string | null {
    return this.secrets[key] ?? null
  }
  setSecret(key: string, value: string | null): void {
    if (value) this.secrets[key] = value
    else delete this.secrets[key]
  }
}

function fakeApi(): { api: ReturnType<Deps['api']>; made: { type: string; input: unknown }[] } {
  const made: { type: string; input: unknown }[] = []
  const urls = new Set<string>()
  const create = (type: string) => async (input: unknown) => {
    made.push({ type, input })
    return { id: `${type}-${made.length}`, title: 'x' }
  }
  const api = {
    ideas: { create: create('idea') },
    notes: { create: create('note'), remove: async () => undefined },
    snippets: { create: create('snippet') },
    bookmarks: {
      createFromUrl: async (input: { url: string }) => {
        const existing = urls.has(input.url)
        urls.add(input.url)
        if (!existing) made.push({ type: 'bookmark', input })
        return { bookmark: { id: 'b', title: '' }, existing }
      }
    },
    files: { add: create('file') }
  }
  return { api: api as unknown as ReturnType<Deps['api']>, made }
}

interface Setup {
  transport: ScriptedTransport
  store: MemoryStore
  service: InstanceType<typeof TelegramService>
  made: { type: string; input: unknown }[]
  waits: number[]
  clock: { now: number }
  changed: string[][]
  emitted: TelegramStatus[]
  run: (...steps: Step[]) => Promise<void>
}

function setup(opts: { paired?: boolean } = {}): Setup {
  const transport = new ScriptedTransport()
  const store = new MemoryStore()
  const { api, made } = fakeApi()
  const waits: number[] = []
  const clock = { now: 1_700_000_000_000 }
  const changed: string[][] = []
  const emitted: TelegramStatus[] = []
  const service = new TelegramService({
    store,
    secrets: { encrypt: (s) => `enc:${s}`, decrypt: (s) => s.slice(4) },
    transport,
    api: () => api,
    mode: 'live',
    changed: (t) => void changed.push(t),
    emit: (st) => void emitted.push(st),
    now: () => clock.now,
    sleep: async (ms) => void waits.push(ms)
  })
  if (opts.paired) {
    store.setSecret('telegram:token', `enc:${TOKEN}`)
    store.updateTelegram({ chatId: ME, userId: ME, botUsername: 'my_vault_bot' })
  }
  /** Runs the script through one polling session. */
  const run = async (...steps: Step[]): Promise<void> => {
    transport.steps.push(...steps)
    const drained = transport.untilDrained()
    service.start()
    await drained
    service.stop()
    await service.idle()
  }
  return { transport, store, service, made, waits, clock, changed, emitted, run }
}

let nextId = 100
const msg = (
  text: string,
  over: { chatId?: number; fromId?: number; type?: string; date?: number } = {}
): TgUpdate => ({
  update_id: nextId++,
  message: {
    message_id: nextId,
    date: over.date ?? 1_700_000_000,
    chat: { id: over.chatId ?? ME, type: over.type ?? 'private' },
    from: { id: over.fromId ?? over.chatId ?? ME },
    text
  }
})

describe('the token', () => {
  it('is checked by its format and by getMe; only «saved» comes back', async () => {
    const { service, store, transport } = setup()
    await expect(service.saveToken({ token: 'not a token' })).rejects.toThrow()
    transport.meStatus = 401
    await expect(service.saveToken({ token: TOKEN })).rejects.toThrow(/не впізнав токен/)
    expect(store.secret('telegram:token')).toBeNull()
    transport.meStatus = 200
    const status = await service.saveToken({ token: ` ${TOKEN} ` })
    service.stop()
    expect(status).toMatchObject({ hasToken: true, botUsername: 'my_vault_bot', paired: false })
    expect(store.secret('telegram:token')).toBe(`enc:${TOKEN}`)
    expect(JSON.stringify(status)).not.toContain(TOKEN.split(':')[1])
  })

  it('removing it stops the bot and forgets the chat', () => {
    const { service, store } = setup({ paired: true })
    const status = service.removeToken()
    expect(status).toMatchObject({ hasToken: false, paired: false, state: 'off' })
    expect(store.secret('telegram:token')).toBeNull()
    expect(store.telegram.chatId).toBeNull()
  })

  it('is never logged, not even when the request failing quotes the address', async () => {
    const { run } = setup({ paired: true })
    logged.length = 0
    await run('offline', { status: 500 }, { status: 409 })
    expect(logged.length).toBeGreaterThan(0)
    expect(JSON.stringify(logged)).not.toContain(TOKEN.split(':')[1])
  })
})

describe('pairing', () => {
  it('only «/start КОД» from a private chat pairs it; messages before that save nothing', async () => {
    const { service, store, transport, made, run } = setup()
    await service.saveToken({ token: TOKEN })
    service.stop()
    const { code } = service.startPairing()
    const wrong = code === '000000' ? '111111' : '000000'
    await run([msg('привіт'), msg(`/start ${wrong}`), msg(`/start ${code}`)])
    expect(made).toEqual([])
    expect(transport.sent.map((s) => s.text)).toEqual([
      NOT_PAIRED,
      expect.stringMatching(/Код не підходить/),
      expect.stringMatching(/Чат підключено/)
    ])
    expect(store.telegram).toMatchObject({ chatId: ME, userId: ME })
    expect(service.status()).toMatchObject({ paired: true, pairing: null })
  })

  it('a group or a stranger can not pair, and a paired chat refuses a new code', async () => {
    const { service, store, run } = setup()
    await service.saveToken({ token: TOKEN })
    service.stop()
    const { code } = service.startPairing()
    await run([msg(`/start ${code}`, { chatId: -100, fromId: 7, type: 'group' })])
    expect(store.telegram.chatId).toBeNull()
    await run([msg(`/start ${code}`, { chatId: 42 })])
    expect(store.telegram.chatId).toBe(42)
    expect(() => service.startPairing()).toThrow(/уже підключено/)
    service.unpair()
    expect(service.status().paired).toBe(false)
  })
})

describe('after pairing', () => {
  it('only the paired chat creates records; others hear one neutral line once', async () => {
    const { transport, made, run } = setup({ paired: true })
    const viaBot = msg('від бота')
    viaBot.message!.via_bot = { id: 9, is_bot: true }
    const edited: TgUpdate = { update_id: nextId++, edited_message: msg('правка').message }
    await run([
      msg('чужа ідея', { chatId: 77 }),
      msg('ще одна', { chatId: 77 }),
      msg('у групі', { chatId: -5, fromId: ME, type: 'group' }),
      viaBot,
      edited
    ])
    expect(made).toEqual([])
    expect(transport.sent).toEqual([{ chatId: 77, text: FOREIGN }])
  })

  it('creates through the Api and answers with the section', async () => {
    const { transport, made, changed, run } = setup({ paired: true })
    await run([
      msg('Нова ідея\nподробиці'),
      msg('https://example.com/post глянути'),
      msg('https://example.com/post'),
      msg('Н: Нотатка'),
      msg('код: Сума\nconst a = 1'),
      msg('код:'),
      msg('/help')
    ])
    expect(made.map((m) => m.type)).toEqual(['idea', 'bookmark', 'note', 'snippet'])
    expect(made[0].input).toEqual({ title: 'Нова ідея', body: 'подробиці' })
    expect(made[1].input).toMatchObject({ url: 'https://example.com/post', notes: 'глянути' })
    expect(transport.sent.map((s) => s.text)).toEqual([
      '✓ Додано в Ідеї',
      '✓ Додано в Закладки',
      '✓ Уже є в Закладках',
      '✓ Додано в Нотатки',
      '✓ Додано в Сніпети',
      expect.stringMatching(/^✗ Не вдалося: після «код:»/),
      HELP
    ])
    expect(changed).toEqual([['idea'], ['bookmark'], ['note'], ['snippet']])
  })

  it('saves the offset of each handled update; the next start continues after it', async () => {
    const { store, transport, run } = setup({ paired: true })
    const a = msg('перша')
    const b = msg('друга')
    await run([a, b])
    expect(store.telegram.offset).toBe(b.update_id + 1)
    transport.calls.length = 0
    await run([])
    expect(transport.calls.find((c) => c.method === 'getUpdates')?.params).toMatchObject({
      offset: b.update_id + 1,
      allowed_updates: ['message']
    })
  })

  it('stops creating past the limit of a minute', async () => {
    const { transport, made, run, clock } = setup({ paired: true })
    const many = Array.from({ length: RATE_LIMIT.perMinute + 2 }, (_, i) => msg(`ідея ${i}`))
    await run(many)
    expect(made).toHaveLength(RATE_LIMIT.perMinute)
    expect(transport.sent.at(-1)?.text).toMatch(/забагато повідомлень/)
    clock.now += RATE_LIMIT.windowMs
    await run([msg('після паузи')])
    expect(made).toHaveLength(RATE_LIMIT.perMinute + 1)
  })

  it('a picture becomes a note with the file; a program or a big file is refused', async () => {
    const { transport, made, run } = setup({ paired: true })
    const png = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0, 0])
    const photo = (caption?: string, size = 100): TgUpdate => {
      const u = msg('')
      delete u.message!.text
      u.message!.caption = caption
      u.message!.photo = [{ file_id: 'p', file_size: size }]
      return u
    }
    transport.file = { bytes: png }
    await run([photo('Схема\nдля бота')])
    expect(made.map((m) => m.type)).toEqual(['note', 'file'])
    expect(made[0].input).toEqual({ title: 'Схема', body: 'для бота' })
    expect(made[1].input).toMatchObject({
      ref: { type: 'note', id: 'note-1' },
      source: { kind: 'bytes', name: 'telegram-photo.png', mime: 'image/png' }
    })
    transport.file = { bytes: new TextEncoder().encode('MZ-this-is-a-program') }
    await run([photo()])
    transport.downloads = 0
    await run([photo(undefined, TELEGRAM_FILE_MAX_BYTES + 1)])
    expect(transport.downloads).toBe(0)
    expect(made).toHaveLength(2)
    expect(transport.sent.map((s) => s.text)).toEqual([
      '✓ Додано в Нотатки',
      expect.stringMatching(/^✗ Не вдалося: беру лише фото/),
      '✗ Не вдалося: файл більший за 10 МБ'
    ])
  })
})

describe('polling problems', () => {
  it('a revoked token stops polling and says what to do', async () => {
    const { service, transport, waits } = setup({ paired: true })
    transport.steps.push({ status: 401 })
    service.start()
    await service.idle()
    expect(service.status()).toMatchObject({ state: 'error', error: TOKEN_REVOKED })
    expect(waits).toEqual([])
  })

  it('network errors and 409 back off 1, 2, 4… seconds up to a minute, say why and keep trying', async () => {
    const { waits, emitted, run } = setup({ paired: true })
    await run(
      'offline',
      'offline',
      { status: 409 },
      'offline',
      'offline',
      'offline',
      'offline',
      'offline',
      { status: 429, retryAfter: 3 },
      []
    )
    expect(waits).toEqual([
      1000,
      2000,
      4000,
      8000,
      16_000,
      32_000,
      BACKOFF.maxMs,
      BACKOFF.maxMs,
      3000
    ])
    const errors = emitted.map((e) => e.error)
    expect(errors).toContain(CONFLICT)
    expect(errors).toContain('Немає зв’язку з Telegram — повторю за 1 с.')
    expect(errors).toContain('Telegram просить зачекати — повторю за 3 с.')
    // Telegram answered again: the error is gone.
    expect(emitted.findLast((e) => e.state !== 'off')).toMatchObject({
      state: 'running',
      error: null
    })
  })
})
