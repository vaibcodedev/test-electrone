/**
 * One message from the paired chat → one record, through the public Api only (as quick add: the module's own
 * validation, search index and revisions apply). Returns the line the bot answers with.
 */
import { ZodError } from 'zod'
import type { Api } from '@shared/api'
import type { EntityType } from '@shared/entity-types'
import { NotFoundError, UserError } from '../../core/util'
import { log } from '../../core/logger'
import { parseText, splitTitle, TEXT_LIMITS, type TelegramIntent } from './parse-text'
import { fileKind, incomingFile, safeFileName, tooBig, type IncomingFile } from './incoming-file'
import { TelegramFileTooLarge } from './transport'
import type { TgMessage } from './types'

export type IntakeApi = Pick<Api, 'ideas' | 'notes' | 'snippets' | 'bookmarks' | 'files'>

/** At most this many records a minute: a huge paste or a flood of forwards stops here. */
export const RATE_LIMIT = { perMinute: 30, windowMs: 60_000 }

export interface IntakeDeps {
  api: () => IntakeApi
  /** The file's bytes from Telegram (at most TELEGRAM_FILE_MAX_BYTES). */
  download: (file: IncomingFile) => Promise<Uint8Array<ArrayBuffer>>
  now: () => number
}

export interface IntakeResult {
  reply: string
  /** What was created; null — nothing (an error, a duplicate bookmark). */
  created: EntityType | null
}

const SECTION: Record<'bookmark' | 'idea' | 'note' | 'snippet', string> = {
  bookmark: 'Закладки',
  idea: 'Ідеї',
  note: 'Нотатки',
  snippet: 'Сніпети'
}

const PREFIX_EXAMPLE: Record<string, string> = {
  н: 'н: Назва нотатки',
  n: 'n: Назва нотатки',
  ід: 'ід: Моя ідея',
  idea: 'idea: Моя ідея',
  код: 'код: Назва, а з нового рядка — код',
  code: 'code: Назва, а з нового рядка — код'
}

export const FILE_KINDS_TEXT = 'беру лише фото, картинки (PNG, JPEG, GIF, WebP) і PDF'

const done = (kind: keyof typeof SECTION): string => `✓ Додано в ${SECTION[kind]}`
export const failed = (reason: string): string => `✗ Не вдалося: ${reason}`

/** A reason fit for the chat: our own Ukrainian errors as they are, anything else — no details. */
function reasonOf(e: unknown): string {
  if (e instanceof UserError || e instanceof NotFoundError) return e.message
  if (e instanceof ZodError) return 'текст не пройшов перевірку Vault'
  return 'внутрішня помилка — подробиці в журналі Vault'
}

export class TelegramIntake {
  private recent: number[] = []

  constructor(private readonly deps: IntakeDeps) {}

  /** False once the minute's quota is used up (the message is not saved). */
  private allow(): boolean {
    const now = this.deps.now()
    this.recent = this.recent.filter((t) => now - t < RATE_LIMIT.windowMs)
    if (this.recent.length >= RATE_LIMIT.perMinute) return false
    this.recent.push(now)
    return true
  }

  async handle(message: TgMessage): Promise<IntakeResult> {
    const file = incomingFile(message)
    const text = (file ? message.caption : message.text) ?? ''
    if (!file && !text.trim())
      return {
        reply: failed(`бот приймає текст і посилання, а з файлів ${FILE_KINDS_TEXT}`),
        created: null
      }
    if (!this.allow())
      return {
        reply: failed('забагато повідомлень за хвилину — надішліть решту трохи згодом'),
        created: null
      }
    try {
      return file ? await this.saveFile(file, text) : await this.saveText(parseText(text))
    } catch (e) {
      if (!(e instanceof UserError || e instanceof NotFoundError))
        log.warn('[telegram] saving a message failed', e instanceof Error ? e.name : typeof e)
      return { reply: failed(reasonOf(e)), created: null }
    }
  }

  private async saveText(intent: TelegramIntent): Promise<IntakeResult> {
    const api = this.deps.api()
    switch (intent.kind) {
      case 'empty':
        return {
          reply: failed(
            `після «${intent.prefix}:» нічого немає — наприклад, «${PREFIX_EXAMPLE[intent.prefix]}»`
          ),
          created: null
        }
      case 'bookmark': {
        const { existing } = await api.bookmarks.createFromUrl({
          url: intent.url,
          title: '',
          notes: intent.notes
        })
        return existing
          ? { reply: '✓ Уже є в Закладках', created: null }
          : { reply: done('bookmark'), created: 'bookmark' }
      }
      case 'idea':
        await api.ideas.create({ title: intent.title, body: intent.body })
        return { reply: done('idea'), created: 'idea' }
      case 'note':
        await api.notes.create({ title: intent.title, body: intent.body })
        return { reply: done('note'), created: 'note' }
      case 'snippet':
        await api.snippets.create({
          title: intent.title,
          code: intent.code,
          language: intent.language
        })
        return { reply: done('snippet'), created: 'snippet' }
    }
  }

  /** A note named by the caption (or the file), the rest of the caption as its text, the file attached. */
  private async saveFile(file: IncomingFile, caption: string): Promise<IntakeResult> {
    const tooLarge = failed('файл більший за 10 МБ')
    if (tooBig(file.size)) return { reply: tooLarge, created: null }
    let bytes: Uint8Array<ArrayBuffer>
    try {
      bytes = await this.deps.download(file)
    } catch (e) {
      if (e instanceof TelegramFileTooLarge) return { reply: tooLarge, created: null }
      log.warn('[telegram] file download failed', e instanceof Error ? e.message : String(e))
      return {
        reply: failed('не вдалося завантажити файл з Telegram — надішліть його ще раз'),
        created: null
      }
    }
    const kind = fileKind(bytes)
    if (!kind) return { reply: failed(FILE_KINDS_TEXT), created: null }
    const fallback = file.photo ? 'Фото з Telegram' : 'Файл з Telegram'
    const name = safeFileName(file.name, kind.ext, file.photo ? 'telegram-photo' : 'telegram-file')
    const named = caption.trim()
      ? splitTitle(caption, TEXT_LIMITS.noteBody)
      : { title: file.photo ? fallback : name.slice(0, TEXT_LIMITS.title), body: '' }
    const api = this.deps.api()
    const note = await api.notes.create({ title: named.title || fallback, body: named.body })
    try {
      await api.files.add({
        ref: { type: 'note', id: note.id },
        source: { kind: 'bytes', name, mime: kind.mime, data: bytes }
      })
    } catch (e) {
      // A note without its file would look saved: it goes to the trash and the chat hears it failed.
      await api.notes.remove(note.id).catch(() => undefined)
      throw e
    }
    return { reply: done('note'), created: 'note' }
  }
}
