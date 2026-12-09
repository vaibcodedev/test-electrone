/** Telegram: a chat message → what to create (prefixes, links, long texts), pairing codes, file names and kinds. */
import { describe, expect, it } from 'vitest'
import { MAX } from '@shared/domain/limits'
import { TELEGRAM_PAIRING } from '@shared/domain/telegram'
import { findLink, parseText, TEXT_LIMITS } from '@main/services/telegram/parse-text'
import { TelegramPairing, TOTAL_ATTEMPTS } from '@main/services/telegram/pairing'
import { fileKind, incomingFile, safeFileName } from '@main/services/telegram/incoming-file'
import { fileUrl, redactToken } from '@main/services/telegram/transport'

describe('parseText', () => {
  it('a link alone is a bookmark; the text around it is its note', () => {
    expect(parseText('https://example.com/a')).toEqual({
      kind: 'bookmark',
      url: 'https://example.com/a',
      notes: ''
    })
    expect(parseText('Подивитись пізніше https://example.com/a?utm_source=x\nцікаво')).toEqual({
      kind: 'bookmark',
      url: 'https://example.com/a',
      notes: 'Подивитись пізніше\nцікаво'
    })
  })

  it('a bare domain on its own is a link; a sentence with a dot is not', () => {
    expect(parseText('github.com/vercel/next.js')).toMatchObject({
      kind: 'bookmark',
      url: 'https://github.com/vercel/next.js'
    })
    expect(parseText('купити молоко. завтра').kind).toBe('idea')
  })

  it('punctuation after a link is not part of it', () => {
    expect(findLink('див. https://x.dev/a.')?.url).toBe('https://x.dev/a')
    expect(findLink('(https://x.dev/a)')?.url).toBe('https://x.dev/a')
    expect(findLink('https://en.wikipedia.org/wiki/Foo_(bar)')?.url).toBe(
      'https://en.wikipedia.org/wiki/Foo_(bar)'
    )
  })

  it('plain text is an idea: the first line is the title, the rest the body', () => {
    expect(parseText('  Зробити бота\nз кодом прив’язки  ')).toEqual({
      kind: 'idea',
      title: 'Зробити бота',
      body: 'з кодом прив’язки'
    })
  })

  it.each([
    ['н: Купити', 'note'],
    ['Н:Купити', 'note'],
    ['n : Купити', 'note'],
    ['N:Купити', 'note'],
    ['ід: Купити', 'idea'],
    ['ІД:Купити', 'idea'],
    ['idea: Купити', 'idea'],
    ['IDEA:Купити', 'idea']
  ])('prefix «%s» → %s', (text, kind) => {
    expect(parseText(text)).toEqual({ kind, title: 'Купити', body: '' })
  })

  it('an explicit prefix wins over a link', () => {
    expect(parseText('н: https://example.com')).toEqual({
      kind: 'note',
      title: 'https://example.com',
      body: ''
    })
  })

  it('«note:» is not a prefix (only the listed ones)', () => {
    expect(parseText('note: hello').kind).toBe('idea')
  })

  it('code: the first line names it, the rest is the code; a fence gives the language', () => {
    expect(parseText('код: Сума\nconst a = 1\nconst b = 2')).toEqual({
      kind: 'snippet',
      title: 'Сума',
      code: 'const a = 1\nconst b = 2',
      language: 'text'
    })
    expect(parseText('CODE: Сума\n```ts\nconst a = 1\n```')).toEqual({
      kind: 'snippet',
      title: 'Сума',
      code: 'const a = 1',
      language: 'typescript'
    })
    expect(parseText('code: npm i zod')).toMatchObject({ title: 'npm i zod', code: 'npm i zod' })
  })

  it('a prefix with nothing after it says so', () => {
    expect(parseText('код:')).toEqual({ kind: 'empty', prefix: 'код' })
    expect(parseText('н:   ')).toEqual({ kind: 'empty', prefix: 'н' })
  })

  it('long texts are clipped, never refused; a long first line keeps the whole text in the body', () => {
    const line = 'а'.repeat(500)
    const r = parseText(line)
    expect(r.kind).toBe('idea')
    if (r.kind !== 'idea') return
    expect(r.title.length).toBeLessThanOrEqual(MAX.title)
    expect(r.title.endsWith('…')).toBe(true)
    expect(r.body).toBe(line)
    const huge = parseText(`н: Назва\n${'б'.repeat(TEXT_LIMITS.noteBody + 100)}`)
    expect(huge.kind === 'note' && huge.body.length).toBe(TEXT_LIMITS.noteBody)
    const notes = parseText(`https://a.dev ${'в'.repeat(TEXT_LIMITS.bookmarkNotes + 10)}`)
    expect(notes.kind === 'bookmark' && notes.notes.length).toBe(TEXT_LIMITS.bookmarkNotes)
  })
})

describe('TelegramPairing', () => {
  const at =
    (t: { now: number }): (() => number) =>
    () =>
      t.now

  it('a fresh code is 6 digits and works once', () => {
    const t = { now: 1_000_000 }
    const p = new TelegramPairing(at(t))
    const { code, expiresAt } = p.start()
    expect(code).toMatch(/^\d{6}$/)
    expect(expiresAt).toBe(t.now + TELEGRAM_PAIRING.ttlMs)
    expect(p.current()?.code).toBe(code)
    expect(p.check(code, 1)).toBe('ok')
    expect(p.check(code, 1)).toBe('none')
    expect(p.current()).toBeNull()
  })

  it('wrong tries lock out that chat only; the owner’s code keeps working', () => {
    const t = { now: 1_000_000 }
    const p = new TelegramPairing(at(t))
    const { code } = p.start()
    const wrong = code === '000000' ? '111111' : '000000'
    for (let i = 1; i < TELEGRAM_PAIRING.attempts; i++) expect(p.check(wrong, 666)).toBe('wrong')
    expect(p.check(wrong, 666)).toBe('expired')
    // Locked out: even the right code from that chat no longer counts.
    expect(p.check(code, 666)).toBe('expired')
    expect(p.check(code, 1)).toBe('ok')
  })

  it('many chats together burn the code (no guessing through many accounts)', () => {
    const t = { now: 1_000_000 }
    const p = new TelegramPairing(at(t))
    const { code } = p.start()
    const wrong = code === '000000' ? '111111' : '000000'
    for (let chat = 0; chat < TOTAL_ATTEMPTS - 1; chat++) expect(p.check(wrong, chat)).toBe('wrong')
    expect(p.check(wrong, 9999)).toBe('expired')
    expect(p.check(code, 1)).toBe('none')
  })

  it('an expired code is refused', () => {
    const t = { now: 1_000_000 }
    const p = new TelegramPairing(at(t))
    const { code } = p.start()
    t.now += TELEGRAM_PAIRING.ttlMs + 1
    expect(p.check(code, 1)).toBe('expired')
  })

  it('a new code replaces the old one', () => {
    const t = { now: 1_000_000 }
    const p = new TelegramPairing(at(t))
    const first = p.start().code
    const second = p.start().code
    if (first !== second) expect(p.check(first, 1)).toBe('wrong')
    expect(p.check(second, 1)).toBe('ok')
  })
})

describe('files from the chat', () => {
  const png = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0, 0])
  const pdf = new TextEncoder().encode('%PDF-1.7\n%âãÏÓ\n')
  const exe = new TextEncoder().encode('MZ\x90\x00\x03\x00\x00\x00\x04\x00\x00\x00')
  const svg = new TextEncoder().encode('<svg xmlns="http://www.w3.org/2000/svg"></svg>')

  it('only pictures and PDF are kept, by their bytes', () => {
    expect(fileKind(png)).toEqual({ mime: 'image/png', ext: '.png' })
    expect(fileKind(pdf)).toEqual({ mime: 'application/pdf', ext: '.pdf' })
    expect(fileKind(exe)).toBeNull()
    expect(fileKind(svg)).toBeNull()
  })

  it('names lose folders, forbidden characters and their extension; the real one is put back', () => {
    expect(safeFileName('..\\..\\Windows\\evil.exe', '.png', 'f')).toBe('evil.png')
    expect(safeFileName('рахунок<1>?.pdf', '.pdf', 'f')).toBe('рахунок1.pdf')
    expect(safeFileName('photo‮gpj.exe', '.jpg', 'f')).toBe('photogpj.jpg')
    expect(safeFileName('CON.pdf', '.pdf', 'telegram-file')).toBe('telegram-file.pdf')
    expect(safeFileName(null, '.jpg', 'telegram-photo')).toBe('telegram-photo.jpg')
    expect(safeFileName('a'.repeat(300) + '.pdf', '.pdf', 'f').length).toBe(104)
  })

  it('the sharpest photo that fits is taken', () => {
    const f = incomingFile({
      message_id: 1,
      date: 0,
      chat: { id: 1, type: 'private' },
      photo: [
        { file_id: 's', file_size: 1000 },
        { file_id: 'm', file_size: 200_000 },
        { file_id: 'xl', file_size: 50 * 1024 * 1024 }
      ]
    })
    expect(f).toEqual({ fileId: 'm', size: 200_000, name: null, photo: true })
  })
})

describe('the token never shows', () => {
  it('is cut out of addresses and texts', () => {
    const token = '123456789:AAHdqTcvCH1vGWJxfSeofSAs0K5PALDsaw'
    expect(redactToken(`request to https://api.telegram.org/bot${token}/getUpdates failed`)).toBe(
      'request to https://api.telegram.org/bot***/getUpdates failed'
    )
    expect(redactToken(`token ${token}`)).toBe('token ***')
    expect(redactToken('at 12:30 the meeting')).toBe('at 12:30 the meeting')
  })

  it('file paths from Telegram can only point into its file storage', () => {
    expect(fileUrl('1:x', 'photos/file_1.jpg')).toBe(
      'https://api.telegram.org/file/bot1:x/photos/file_1.jpg'
    )
    expect(() => fileUrl('1:x', '../../evil')).toThrow()
    expect(() => fileUrl('1:x', 'https://evil.dev/x')).toThrow()
    expect(() => fileUrl('1:x', '/etc/passwd')).toThrow()
  })
})
