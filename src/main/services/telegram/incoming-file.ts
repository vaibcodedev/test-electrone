/**
 * Photos and files from the chat. Only what can't run and can be checked by its own bytes is kept: pictures
 * (PNG, JPEG, GIF, WebP — `imageKind`) and PDF. The name the sender gave is cleaned and gets the extension of what
 * the bytes really are (an «.exe» renamed to «.jpg» is refused: its bytes aren't a picture; SVG never passes).
 */
import { TELEGRAM_FILE_MAX_BYTES } from '@shared/domain/telegram'
import { imageKind } from '../link-meta/parse-meta'
import type { TgMessage } from './types'

export interface IncomingFile {
  fileId: string
  /** What Telegram says the size is; null — unknown (the download is capped anyway). */
  size: number | null
  /** The sender's file name (documents), null for photos. */
  name: string | null
  photo: boolean
}

/** The file of a message: the biggest photo size that fits, or the document; null — no file. */
export function incomingFile(message: TgMessage): IncomingFile | null {
  if (Array.isArray(message.photo) && message.photo.length) {
    const sizes = message.photo.filter((p) => typeof p?.file_id === 'string')
    const fitting = sizes.filter((p) => (p.file_size ?? 0) <= TELEGRAM_FILE_MAX_BYTES)
    // Telegram lists sizes from the smallest; the last fitting one is the sharpest that Vault takes.
    const best = (fitting.length ? fitting : sizes).at(-1)
    return best
      ? { fileId: best.file_id, size: best.file_size ?? null, name: null, photo: true }
      : null
  }
  const doc = message.document
  if (doc && typeof doc.file_id === 'string')
    return {
      fileId: doc.file_id,
      size: typeof doc.file_size === 'number' ? doc.file_size : null,
      name: typeof doc.file_name === 'string' ? doc.file_name : null,
      photo: false
    }
  return null
}

export const tooBig = (size: number | null): boolean =>
  size !== null && size > TELEGRAM_FILE_MAX_BYTES

/** What the bytes are; null — not a kind Vault keeps from the chat. */
export function fileKind(bytes: Uint8Array): { mime: string; ext: string } | null {
  const image = imageKind(bytes)
  if (image && image.mime !== 'image/x-icon') return image
  // «%PDF-»
  if (
    bytes.length > 5 &&
    bytes[0] === 0x25 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x44 &&
    bytes[3] === 0x46 &&
    bytes[4] === 0x2d
  )
    return { mime: 'application/pdf', ext: '.pdf' }
  return null
}

/** Control characters, Windows-forbidden ones and the bidi overrides that make «gpj.exe» read as «exe.jpg». */
function isUnsafeChar(ch: string): boolean {
  const c = ch.codePointAt(0) ?? 0
  return (
    c < 0x20 ||
    c === 0x7f ||
    '<>:"|?*'.includes(ch) ||
    (c >= 0x202a && c <= 0x202e) ||
    (c >= 0x2066 && c <= 0x2069)
  )
}

/** Windows-reserved names: «CON.pdf» can't be created. */
const RESERVED = /^(con|prn|aux|nul|com\d|lpt\d)$/i

/**
 * A name safe to show and to store: no folders, no control or Windows-forbidden characters, no trailing dots and
 * spaces, at most 100 characters, and the extension of the real kind. Empty → `fallback`.
 */
export function safeFileName(raw: string | null, ext: string, fallback: string): string {
  const last = (raw ?? '').split(/[\\/]/).pop() ?? ''
  const base = [...last]
    .filter((ch) => !isUnsafeChar(ch))
    .join('')
    .replace(/\.[^.]*$/, '')
    .replace(/[. ]+$/, '')
    .trim()
    .slice(0, 100)
  const stem = base && !RESERVED.test(base) ? base : fallback
  return `${stem}${ext}`
}
