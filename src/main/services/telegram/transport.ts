/**
 * The port to Telegram: the app talks to https://api.telegram.org through Electron's net (net-transport.ts), unit
 * tests through a fake that never touches the network, e2e through fake-transport.ts. Only this host, only the
 * token in the path — nothing from a message is ever requested.
 */

export const TELEGRAM_ORIGIN = 'https://api.telegram.org'

/** The HTTP status and the parsed JSON envelope ({ ok, result } / { ok: false, error_code, description }). */
export interface TelegramReply {
  status: number
  body: unknown
}

export interface TelegramTransport {
  /** POST /bot<token>/<method> with a JSON body. Throws TelegramNetworkError when no answer came. */
  call(
    token: string,
    method: string,
    params: Record<string, unknown>,
    signal: AbortSignal
  ): Promise<TelegramReply>
  /** GET /file/bot<token>/<filePath>: at most `maxBytes` (more — refused), never run or opened. */
  download(
    token: string,
    filePath: string,
    maxBytes: number,
    signal: AbortSignal
  ): Promise<Uint8Array<ArrayBuffer>>
}

/** Telegram answered with an error: 401 — the token was revoked, 409 — someone else polls the bot, 429 — too often. */
export class TelegramApiError extends Error {
  constructor(
    readonly status: number,
    description: string,
    /** Seconds Telegram asked to wait (429). */
    readonly retryAfter: number | null = null
  ) {
    super(redactToken(description))
    this.name = 'TelegramApiError'
  }
}

/** No answer: offline, DNS, timeout, a broken connection or a body that isn't JSON. */
export class TelegramNetworkError extends Error {
  constructor(reason: string) {
    super(redactToken(reason))
    this.name = 'TelegramNetworkError'
  }
}

/** The file is bigger than Vault takes. */
export class TelegramFileTooLarge extends Error {
  constructor() {
    super('file too large')
    this.name = 'TelegramFileTooLarge'
  }
}

/**
 * A token never reaches the log, an error or the renderer: «…/bot123:AAx…/getUpdates» → «…/bot***\/getUpdates»,
 * and a bare «123:AAx…» → «***».
 */
export function redactToken(text: string): string {
  return text.replace(/bot\d+:[\w-]+/g, 'bot***').replace(/\d+:[\w-]{20,}/g, '***')
}

/** The address of a method, for the transport only (never logged as is). */
export const methodUrl = (token: string, method: string): string =>
  `${TELEGRAM_ORIGIN}/bot${token}/${method}`

/**
 * The address of a file. `filePath` comes from getFile: letters, digits, «_», «-», «.» and «/» only, no «..» —
 * anything else is refused, so the request can only go to Telegram's file storage.
 */
export function fileUrl(token: string, filePath: string): string {
  if (!/^[\w\-./]{1,300}$/.test(filePath) || filePath.includes('..') || filePath.startsWith('/'))
    throw new TelegramNetworkError('unexpected file path')
  return `${TELEGRAM_ORIGIN}/file/bot${token}/${filePath}`
}
