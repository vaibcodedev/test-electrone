/** Telegram's network side without the network: big batches are read whole, errors never carry the token. */
import { describe, expect, it, vi } from 'vitest'

vi.mock('electron', async () => (await import('./support/electron-mock')).electronMock)
vi.mock('@main/core/logger', async () => (await import('./support/electron-mock')).loggerMock)

const { netTransport, ENVELOPE_MAX_BYTES } = await import('@main/services/telegram/net-transport')
const { TelegramNetworkError, TelegramFileTooLarge } =
  await import('@main/services/telegram/transport')
const { appendNotes } = await import('@main/services/telegram/intake')

const TOKEN = '123456789:AAHdqTcvCH1vGWJxfSeofSAs0K5PALDsaw'
const SECRET = TOKEN.split(':')[1]

describe('netTransport', () => {
  it('reads a batch of several megabytes whole (it is never asked again for its size)', async () => {
    const text = 'я'.repeat(4096)
    const updates = Array.from({ length: 50 }, (_, i) => ({
      update_id: i,
      message: { message_id: i, date: 0, chat: { id: 1, type: 'private' }, text, entities: [] }
    }))
    const body = JSON.stringify({ ok: true, result: updates })
    // Heavier than the old 2 MB cap, well under the new one.
    const padded = body.replace('"ok":true', `"ok":true,"pad":"${'x'.repeat(3 * 1024 * 1024)}"`)
    expect(padded.length).toBeGreaterThan(3 * 1024 * 1024)
    expect(padded.length).toBeLessThan(ENVELOPE_MAX_BYTES)
    const transport = netTransport(async () => new Response(padded, { status: 200 }))
    const reply = await transport.call(TOKEN, 'getUpdates', {}, new AbortController().signal)
    expect((reply.body as { result: unknown[] }).result).toHaveLength(50)
  })

  it('a failed request never carries the token, whatever the fetch error said', async () => {
    const fail = netTransport(async (url) => {
      throw new Error(`request to ${url} failed, reason: ECONNRESET`)
    })
    const signal = new AbortController().signal
    const errors = await Promise.all([
      fail.call(TOKEN, 'getUpdates', {}, signal).catch((e: unknown) => e),
      fail.download(TOKEN, 'photos/a.jpg', 100, signal).catch((e: unknown) => e)
    ])
    for (const e of errors) {
      expect(e).toBeInstanceOf(TelegramNetworkError)
      expect(String((e as Error).message)).not.toContain(SECRET)
      expect(String((e as Error).message)).toContain('bot***')
    }
  })

  it('an aborted request is a clean «aborted», not the original error', async () => {
    const controller = new AbortController()
    controller.abort()
    const transport = netTransport(async (url) => {
      throw new Error(`aborted ${url}`)
    })
    const e = await transport.call(TOKEN, 'getMe', {}, controller.signal).catch((x: unknown) => x)
    expect(e).toBeInstanceOf(TelegramNetworkError)
    expect((e as Error).message).toBe('aborted')
  })

  it('a file over the limit is refused while reading', async () => {
    const transport = netTransport(async () => new Response(new Uint8Array(2000)))
    await expect(
      transport.download(TOKEN, 'documents/a.pdf', 1000, new AbortController().signal)
    ).rejects.toBeInstanceOf(TelegramFileTooLarge)
  })
})

describe('appendNotes', () => {
  it('adds the text under the notes, once, within the limit', () => {
    expect(appendNotes('', 'нове', 100)).toBe('нове')
    expect(appendNotes('було', 'нове', 100)).toBe('було\n\nнове')
    expect(appendNotes('було\n\nнове', 'нове', 100)).toBeNull()
    expect(appendNotes('було', '   ', 100)).toBeNull()
    expect(appendNotes('було', 'довгий текст', 10)).toBe('було\n\nдовг')
    expect(appendNotes('x'.repeat(10), 'ще', 10)).toBeNull()
  })
})
