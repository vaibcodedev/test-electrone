/**
 * One message from the paired chat → one record, through the public Api only (as quick add: the module's own
 * validation, search index and revisions apply). Returns the line the bot answers with.
 *
 * Messages are handled one by one; past RATE_LIMIT a minute the next one waits for the window to free up (nothing is
 * dropped). When the bot is stopped meanwhile (`signal`), `handle` throws and the message is handled after the
 * restart — never half-saved and never lost.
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

export type IntakeApi = Pick<Api, 'ideas' | 'notes' | 'snippets' | 'bookmarks' | 'files' | 'trash'>

/** At most this many records a minute: a huge paste or a flood of forwards is slowed down, not dropped. */
export const RATE_LIMIT = { perMinute: 30, windowMs: 60_000 }

export interface IntakeDeps {
  api: () => IntakeApi
  /** The file's bytes from Telegram (at most TELEGRAM_FILE_MAX_BYTES); aborted with `signal`. */
  download: (file: IncomingFile, signal: AbortSignal) => Promise<Uint8Array<ArrayBuffer>>
  now: () => number
  /** Waits `ms`, or less when the signal aborts. */
  sleep: (ms: number, signal: AbortSignal) => Promise<void>
}

export interface IntakeResult {
  reply: string
  /** What was created or changed; null — nothing (an error, the same bookmark again). */
  saved: EntityType | null
  /** A new record (counted in the status), not a change of an existing one. */
  added: boolean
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

export const failed = (reason: string): string => `✗ Не вдалося: ${reason}`
const nothing = (reply: string): IntakeResult => ({ reply, saved: null, added: false })
const created = (kind: keyof typeof SECTION): IntakeResult => ({
  reply: `✓ Додано в ${SECTION[kind]}`,
  saved: kind,
  added: true
})

/** A reason fit for the chat: our own Ukrainian errors as they are, anything else — no details. */
function reasonOf(e: unknown): string {
  if (e instanceof UserError || e instanceof NotFoundError) return e.message
  if (e instanceof ZodError) return 'текст не пройшов перевірку Vault'
  return 'внутрішня помилка — подробиці в журналі Vault'
}

/** The saved bookmark's notes with the new text below them; null — it is there already or nothing fits. */
export function appendNotes(current: string, extra: string, max: number): string | null {
  const add = extra.trim()
  if (!add || current.includes(add)) return null
  const head = current.trimEnd()
  const room = max - head.length - (head ? 2 : 0)
  if (room <= 0) return null
  return head ? `${head}\n\n${add.slice(0, room)}` : add.slice(0, room)
}

export class TelegramIntake {
  private recent: number[] = []

  constructor(private readonly deps: IntakeDeps) {}

  /** Waits until the minute's window has room, then takes a place in it. */
  private async slot(signal: AbortSignal): Promise<void> {
    for (;;) {
      signal.throwIfAborted()
      const now = this.deps.now()
      this.recent = this.recent.filter((t) => now - t < RATE_LIMIT.windowMs)
      if (this.recent.length < RATE_LIMIT.perMinute) {
        this.recent.push(now)
        return
      }
      await this.deps.sleep(this.recent[0] + RATE_LIMIT.windowMs - now, signal)
    }
  }

  async handle(message: TgMessage, signal: AbortSignal): Promise<IntakeResult> {
    const file = incomingFile(message)
    const text = (file ? message.caption : message.text) ?? ''
    if (!file && !text.trim())
      return nothing(failed(`бот приймає текст і посилання, а з файлів ${FILE_KINDS_TEXT}`))
    await this.slot(signal)
    try {
      return file ? await this.saveFile(file, text, signal) : await this.saveText(parseText(text))
    } catch (e) {
      if (signal.aborted) throw e
      if (!(e instanceof UserError || e instanceof NotFoundError))
        log.warn('[telegram] saving a message failed', e instanceof Error ? e.name : typeof e)
      return nothing(failed(reasonOf(e)))
    }
  }

  private async saveText(intent: TelegramIntent): Promise<IntakeResult> {
    const api = this.deps.api()
    switch (intent.kind) {
      case 'empty':
        return nothing(
          failed(
            `після «${intent.prefix}:» нічого немає — наприклад, «${PREFIX_EXAMPLE[intent.prefix]}»`
          )
        )
      case 'bookmark':
        return this.saveBookmark(intent.url, intent.notes)
      case 'idea':
        await api.ideas.create({ title: intent.title, body: intent.body })
        return created('idea')
      case 'note':
        await api.notes.create({ title: intent.title, body: intent.body })
        return created('note')
      case 'snippet':
        await api.snippets.create({
          title: intent.title,
          code: intent.code,
          language: intent.language
        })
        return created('snippet')
    }
  }

  /** The same page again: not a second bookmark, but its text goes under the saved one's notes. */
  private async saveBookmark(url: string, notes: string): Promise<IntakeResult> {
    const api = this.deps.api()
    const { bookmark, existing } = await api.bookmarks.createFromUrl({ url, title: '', notes })
    if (!existing) return created('bookmark')
    const next = appendNotes(bookmark.notes ?? '', notes, TEXT_LIMITS.bookmarkNotes)
    if (next === null)
      return nothing(
        notes.trim() && !(bookmark.notes ?? '').includes(notes.trim())
          ? '✓ Уже є в Закладках (нотатка закладки заповнена — текст не дописано)'
          : '✓ Уже є в Закладках'
      )
    await api.bookmarks.update({ id: bookmark.id, patch: { notes: next } })
    return {
      reply: '✓ Уже є в Закладках — текст дописано в нотатку',
      saved: 'bookmark',
      added: false
    }
  }

  /** A note named by the caption (or the file), the rest of the caption as its text, the file attached. */
  private async saveFile(
    file: IncomingFile,
    caption: string,
    signal: AbortSignal
  ): Promise<IntakeResult> {
    const tooLarge = failed('файл більший за 10 МБ')
    if (tooBig(file.size)) return nothing(tooLarge)
    let bytes: Uint8Array<ArrayBuffer>
    try {
      bytes = await this.deps.download(file, signal)
    } catch (e) {
      if (signal.aborted) throw e
      if (e instanceof TelegramFileTooLarge) return nothing(tooLarge)
      log.warn('[telegram] file download failed', e instanceof Error ? e.message : String(e))
      return nothing(failed('не вдалося завантажити файл з Telegram — надішліть його ще раз'))
    }
    const kind = fileKind(bytes)
    if (!kind) return nothing(failed(FILE_KINDS_TEXT))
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
      // A note without its file would look saved: it is deleted for good (not left in the trash).
      await api.trash.purge({ type: 'note', id: note.id }).catch((err: unknown) => {
        log.warn(
          '[telegram] dropping the note failed',
          err instanceof Error ? err.name : typeof err
        )
      })
      throw e
    }
    return created('note')
  }
}
