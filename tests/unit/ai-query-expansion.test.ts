/**
 * «Розумний пошук по базі»: the model's word list read strictly, exact queries left alone, a failure never failing
 * the chat, the session cache, and the merge where the question's own words outrank the synonyms.
 */
import { describe, expect, it, vi } from 'vitest'
import type { AiChat } from '@shared/domain/ai-chat'
import type { EntityRef } from '@shared/domain/common'
import { AiCancelledError } from '@main/services/ai/adapter'
import { AiChatService, type AiChatBase, type AiRequester } from '@main/services/ai/chat'
import type { AiActionRunner } from '@main/services/ai/actions'
import {
  EXPAND_MAX,
  EXPAND_SYSTEM,
  looksExact,
  mergeRanked,
  parseExpansion,
  QueryExpander,
  synonymStem,
  type AiExpansionState
} from '@main/services/ai/query-expansion'
import { UserError } from '@main/core/util'

vi.mock('electron', async () => (await import('./support/electron-mock')).electronMock)
vi.mock('@main/core/logger', async () => (await import('./support/electron-mock')).loggerMock)

const reply = (text: string): Awaited<ReturnType<AiRequester['request']>> => ({
  text,
  model: 'stub',
  inputTokens: 5,
  outputTokens: 5
})

describe('the model’s answer', () => {
  it('a plain list: lower case, no duplicates, uk and en', () => {
    expect(parseExpansion('Оплата, платіж, Рахунок, інвойс, payment, Invoice, оплата')).toEqual([
      'оплата',
      'платіж',
      'рахунок',
      'інвойс',
      'payment',
      'invoice'
    ])
  })

  it('list marks, quotes, code fences, thinking and lines are dropped; a sentence is skipped whole', () => {
    const text = [
      '<think>the user wants synonyms of payment</think>',
      'Here are the related words for your search query:',
      '```',
      '1. "рахунок"',
      '- «платіж»;',
      '* e-mail',
      '```'
    ].join('\n')
    expect(parseExpansion(text)).toEqual(['рахунок', 'платіж', 'e-mail'])
  })

  it('FTS operators, quotes, stars and brackets never pass: dropped from the edges, or the word is', () => {
    expect(
      parseExpansion('AND, OR, NOT, NEAR, plat*, "a" OR "b", col:value, (x), ^start, x^2, a"b')
    ).toEqual(['plat', 'start'])
  })

  it('too long words, too many words, a single letter; garbage and an empty answer give nothing', () => {
    const long = 'щ'.repeat(41)
    const many = Array.from({ length: 30 }, (_, i) => `слово${i}`).join(', ')
    expect(parseExpansion(`${long}, я, ok`)).toEqual(['ok'])
    expect(parseExpansion(many)).toHaveLength(EXPAND_MAX)
    expect(parseExpansion('')).toEqual([])
    expect(parseExpansion('!!! ??? ... --- ***')).toEqual([])
    expect(parseExpansion('{"words": ["a", "b"]}')).toEqual(['words'])
  })

  it('a word with an apostrophe is split there, as the index splits it', () => {
    expect(parseExpansion("зв’язок, памʼять, сім'я, don‘t")).toEqual([
      'зв',
      'язок',
      'пам',
      'ять',
      'сім',
      'don'
    ])
  })

  it('letters of any script and combined forms are kept as one normalized word', () => {
    expect(parseExpansion('ґанок, café, Straße, 東京, ﬁle')).toEqual([
      'ґанок',
      'café',
      'straße',
      '東京',
      'file'
    ])
  })
})

describe('which questions are widened', () => {
  it('plain questions are, even of one word', () => {
    expect(looksExact('що я писав про оплату')).toBe(false)
    expect(looksExact('оплата')).toBe(false)
    expect(looksExact('як налаштувати WSL2 для Docker?')).toBe(false)
  })

  it('addresses, e-mails, paths, code, identifiers and quoted phrases are not', () => {
    for (const q of [
      'https://example.com/docs',
      'www.example.com',
      'olena@example.com',
      'C:\\Users\\me\\file',
      'useEffect cleanup',
      'error TS2345',
      'package.json scripts',
      'const x = 1;',
      'snake_case_name',
      '"точна фраза"',
      '«точна фраза»',
      '3f2a9c1e-77b0-4d2e'
    ])
      expect(looksExact(q), q).toBe(true)
  })
})

function expander(
  answer: (prompt: string) => Promise<ReturnType<typeof reply>>,
  state: Partial<AiExpansionState> = {}
): {
  x: QueryExpander
  request: ReturnType<typeof vi.fn<AiRequester['request']>>
  state: AiExpansionState
} {
  const request = vi.fn<AiRequester['request']>(async (req) => answer(req.prompt))
  const now: AiExpansionState = { enabled: true, consented: true, connection: 'a', ...state }
  return {
    x: new QueryExpander({ ai: { request }, state: () => now, timeoutMs: 50 }),
    request,
    state: now
  }
}

describe('the expansion request', () => {
  it('sends only the question, as a helper request with a short timeout and the chat’s key', async () => {
    const { x, request } = expander(async () => reply('рахунок, платіж'))
    expect(await x.expand('  що я писав\nпро оплату ', 'k1')).toEqual(['рахунок', 'платіж'])
    const [req, opts] = request.mock.calls[0]
    expect(req).toEqual({
      system: EXPAND_SYSTEM,
      prompt: 'що я писав про оплату',
      maxTokens: 1024,
      effort: 'low'
    })
    expect(opts).toEqual({
      recordText: false,
      key: 'k1',
      timeoutMs: 50,
      helper: true,
      signal: expect.any(AbortSignal)
    })
    expect(opts.signal?.aborted).toBe(false)
  })

  it('switched off, no consent yet for a cloud provider, or an exact query — no request at all', async () => {
    const off = expander(async () => reply('x'), { enabled: false })
    expect(await off.x.expand('оплата')).toEqual([])
    expect(off.request).not.toHaveBeenCalled()
    // The question would go out before the warning: after the consent it is asked.
    const cloud = expander(async () => reply('платіж'), { consented: false })
    expect(await cloud.x.expand('оплата')).toEqual([])
    expect(cloud.request).not.toHaveBeenCalled()
    cloud.state.consented = true
    expect(await cloud.x.expand('оплата')).toEqual(['платіж'])
    const on = expander(async () => reply('x'))
    expect(await on.x.expand('https://example.com')).toEqual([])
    expect(on.request).not.toHaveBeenCalled()
  })

  it('its deadline really stops the request; two timeouts in a row — off until the connection changes', async () => {
    let signal: AbortSignal | undefined
    const slow = expander(() => new Promise(() => undefined))
    slow.request.mockImplementation((_req, opts) => {
      signal = opts.signal
      return new Promise(() => undefined)
    })
    expect(await slow.x.expand('оплата')).toEqual([])
    expect(signal?.aborted).toBe(true)
    expect(await slow.x.expand('платежі')).toEqual([])
    expect(await slow.x.expand('рахунки')).toEqual([])
    expect(slow.request).toHaveBeenCalledTimes(2)
    // Another model: asked again.
    slow.state.connection = 'b'
    expect(await slow.x.expand('рахунки')).toEqual([])
    expect(slow.request).toHaveBeenCalledTimes(3)
  })

  it('a request ended by its own deadline is a timeout, not the person’s «Зупинити»', async () => {
    const { x, request } = expander(async () => reply('x'))
    request.mockImplementation(
      (_req, opts) =>
        new Promise((_, reject) =>
          opts.signal?.addEventListener('abort', () => reject(new AiCancelledError()))
        )
    )
    expect(await x.expand('оплата')).toEqual([])
  })

  it('a success resets the timeouts in a row', async () => {
    let hang = true
    const { x, request } = expander(async () => reply('платіж'))
    request.mockImplementation(() =>
      hang ? new Promise(() => undefined) : Promise.resolve(reply('платіж'))
    )
    expect(await x.expand('один')).toEqual([])
    hang = false
    expect(await x.expand('два')).toEqual(['платіж'])
    hang = true
    expect(await x.expand('три')).toEqual([])
    hang = false
    expect(await x.expand('чотири')).toEqual(['платіж'])
    expect(request).toHaveBeenCalledTimes(4)
  })

  it('a failure, a timeout or garbage gives no words and no error', async () => {
    const failing = expander(async () => {
      throw new UserError('Ліміт запитів вичерпано')
    })
    expect(await failing.x.expand('оплата')).toEqual([])
    const hanging = expander(() => new Promise(() => undefined))
    expect(await hanging.x.expand('оплата')).toEqual([])
    const garbage = expander(async () => reply('{{{ ((( *** ))) }}}'))
    expect(await garbage.x.expand('оплата')).toEqual([])
  })

  it('«Зупинити» (the chat’s key) stops the chat too', async () => {
    const { x } = expander(async () => {
      throw new AiCancelledError()
    })
    await expect(x.expand('оплата', 'k1')).rejects.toBeInstanceOf(AiCancelledError)
  })

  it('the same question in a session is asked once; a failure is not remembered', async () => {
    let fail = true
    const { x, request } = expander(async () => {
      if (fail) throw new UserError('Немає зв’язку')
      return reply('рахунок')
    })
    expect(await x.expand('Оплата')).toEqual([])
    fail = false
    expect(await x.expand('оплата')).toEqual(['рахунок'])
    expect(await x.expand('ОПЛАТА ')).toEqual(['рахунок'])
    expect(request).toHaveBeenCalledTimes(2)
  })

  it('the cache keeps the most recent questions', async () => {
    const { x, request } = expander(async (q) => reply(`слово${q.length}`))
    for (let i = 0; i < 51; i++) await x.expand(`питання ${'я'.repeat(i)}`)
    expect(request).toHaveBeenCalledTimes(51)
    // The first one was pushed out, the last one is still there.
    await x.expand(`питання ${'я'.repeat(50)}`)
    expect(request).toHaveBeenCalledTimes(51)
    await x.expand('питання ')
    expect(request).toHaveBeenCalledTimes(52)
  })
})

const ref = (id: string): EntityRef => ({ type: 'note', id })

describe('synonym stems', () => {
  it('a long word loses two letters, at least five stay', () => {
    expect(synonymStem('рахунок')).toBe('рахун')
    expect(synonymStem('платіж')).toBe('платі')
    expect(synonymStem('invoice')).toBe('invoi')
    expect(synonymStem('оплат')).toBe('оплат')
    expect(synonymStem('api')).toBe('api')
  })
})

describe('merging the results', () => {
  it('the question’s own words outrank synonyms; found both ways goes up; the limit holds', () => {
    const merged = mergeRanked(
      [
        { refs: [ref('a'), ref('b')], weight: 3 },
        { refs: [ref('s1'), ref('b'), ref('s2')], weight: 1 }
      ],
      3
    )
    expect(merged.map((r) => r.id)).toEqual(['b', 'a', 's1'])
    expect(
      mergeRanked(
        [
          { refs: [ref('x')], weight: 2 },
          { refs: [], weight: 1 }
        ],
        6
      )
    ).toEqual([ref('x')])
    expect(mergeRanked([], 6)).toEqual([])
  })
})

describe('«Шукати в моїй базі» with the expansion', () => {
  const RECORDS: Record<string, { title: string; body: string; words: string[] }> = {
    bills: {
      title: 'Рахунки клієнтам',
      body: 'Виставити до 5 числа',
      words: ['рахунки', 'клієнтам']
    },
    pay: { title: 'Оплата хостингу', body: 'Щомісяця', words: ['оплата', 'хостингу'] },
    domain: { title: 'Домен', body: 'Оплата щороку', words: ['домен', 'оплата', 'щороку'] },
    vps: { title: 'VPS', body: 'Оплата картою', words: ['vps', 'оплата', 'картою'] }
  }
  const baseOf = (ids: string[]): AiChatBase => ({
    record: (r) => {
      const rec = RECORDS[r.id]
      return rec ? { ref: r, title: rec.title, body: rec.body } : null
    },
    search: (words) =>
      ids
        // As FTS5 does with `"word"*`: a query word is a prefix of a word of the record.
        .filter((id) => RECORDS[id].words.some((w) => words.some((q) => w.startsWith(q))))
        .map((id) => ref(id)),
    boards: () => []
  })

  function chat(
    words: string[] | Error,
    ids = ['bills', 'pay']
  ): {
    service: AiChatService
    request: ReturnType<typeof vi.fn<AiRequester['request']>>
    expand: ReturnType<typeof vi.fn<(q: string) => Promise<string[]>>>
  } {
    const request = vi.fn<AiRequester['request']>(async () => reply('Ось що знайшлося [1].'))
    const expand = vi.fn<(q: string) => Promise<string[]>>(async () => {
      if (words instanceof Error) throw words
      return words
    })
    const chats = new Map<string, AiChat>()
    const service = new AiChatService({
      ai: { request },
      history: {
        list: () => [],
        get: (id) => chats.get(id) ?? null,
        save: (c) => void chats.set(c.id, c),
        remove: (id) => void chats.delete(id)
      },
      base: baseOf(ids),
      actions: {} as AiActionRunner,
      expander: { expand },
      changed: () => {}
    })
    return { service, request, expand }
  }

  it('no words of its own in the question, or 3 records found by them — no expansion', async () => {
    const empty = chat(['рахунок'])
    await empty.service.send({ text: 'що як де', search: true })
    expect(empty.expand).not.toHaveBeenCalled()
    const enough = chat(['рахунок'], ['bills', 'pay', 'domain', 'vps'])
    await enough.service.send({ text: 'оплата', search: true })
    expect(enough.expand).not.toHaveBeenCalled()
    expect(enough.request.mock.calls[0][0].prompt).not.toContain('Рахунки клієнтам')
  })

  it('finds a record by a synonym (other forms too), below the one found by the question’s own word', async () => {
    // «рахунок» from the model finds «Рахунки»: a synonym is searched by its stem.
    const { service, request } = chat(['рахунок', 'платіж', 'оплату'])
    await service.send({ text: 'оплата', search: true })
    const prompt = request.mock.calls[0][0].prompt
    expect(prompt).toContain('[1] Нотатка «Оплата хостингу»')
    expect(prompt).toContain('[2] Нотатка «Рахунки клієнтам»')
  })

  it('without the expansion only the question’s words are searched', async () => {
    const { service, request } = chat([])
    await service.send({ text: 'оплата', search: true })
    const prompt = request.mock.calls[0][0].prompt
    expect(prompt).toContain('Оплата хостингу')
    expect(prompt).not.toContain('Рахунки клієнтам')
  })

  it('a cancelled expansion stops the chat: no answer is asked for', async () => {
    const { service, request } = chat(new AiCancelledError())
    await expect(service.send({ text: 'оплата', search: true })).rejects.toBeInstanceOf(
      AiCancelledError
    )
    expect(request).not.toHaveBeenCalled()
  })
})
