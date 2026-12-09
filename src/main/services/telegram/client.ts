/** The Bot API methods Vault uses, on top of the transport port: envelopes unwrapped, errors typed. */
import type { TgFile, TgUpdate } from './types'
import { TELEGRAM_FILE_MAX_BYTES } from '@shared/domain/telegram'
import {
  TelegramApiError,
  TelegramFileTooLarge,
  TelegramNetworkError,
  type TelegramTransport
} from './transport'

/** A request that hangs past this is dropped (the long poll itself asks for 25 s). */
const REQUEST_TIMEOUT_MS = 15_000
export const POLL_TIMEOUT_S = 25

interface Envelope {
  ok?: boolean
  result?: unknown
  error_code?: number
  description?: string
  parameters?: { retry_after?: number }
}

/** One signal for «stopped» and «took too long». */
const within = (signal: AbortSignal | undefined, ms: number): AbortSignal =>
  signal ? AbortSignal.any([signal, AbortSignal.timeout(ms)]) : AbortSignal.timeout(ms)

export class TelegramClient {
  constructor(
    private readonly transport: TelegramTransport,
    private readonly token: string
  ) {}

  private async call<T>(
    method: string,
    params: Record<string, unknown>,
    signal?: AbortSignal,
    timeoutMs = REQUEST_TIMEOUT_MS
  ): Promise<T> {
    const reply = await this.transport.call(this.token, method, params, within(signal, timeoutMs))
    const body = (reply.body ?? {}) as Envelope
    if (body.ok === true) return body.result as T
    if (typeof body.error_code !== 'number' && reply.status < 400)
      throw new TelegramNetworkError(`unexpected answer to ${method}`)
    throw new TelegramApiError(
      body.error_code ?? reply.status,
      `${method}: ${body.description ?? `HTTP ${reply.status}`}`,
      typeof body.parameters?.retry_after === 'number' ? body.parameters.retry_after : null
    )
  }

  async getMe(signal?: AbortSignal): Promise<{ id: number; username: string | null }> {
    const me = await this.call<{ id?: unknown; username?: unknown }>('getMe', {}, signal)
    return {
      id: typeof me.id === 'number' ? me.id : 0,
      username: typeof me.username === 'string' ? me.username.slice(0, 100) : null
    }
  }

  /** Long polling: waits up to POLL_TIMEOUT_S for something new, private messages only. */
  async getUpdates(offset: number | null, signal: AbortSignal): Promise<TgUpdate[]> {
    const result = await this.call<unknown>(
      'getUpdates',
      {
        ...(offset !== null ? { offset } : {}),
        timeout: POLL_TIMEOUT_S,
        limit: 50,
        allowed_updates: ['message']
      },
      signal,
      (POLL_TIMEOUT_S + 15) * 1000
    )
    return Array.isArray(result)
      ? result.filter((u): u is TgUpdate => !!u && typeof (u as TgUpdate).update_id === 'number')
      : []
  }

  /** Plain text (no parse mode: nothing in it is markup), without a link preview. */
  async sendMessage(chatId: number, text: string, replyTo?: number): Promise<void> {
    await this.call('sendMessage', {
      chat_id: chatId,
      text: text.slice(0, 4096),
      link_preview_options: { is_disabled: true },
      ...(replyTo
        ? { reply_parameters: { message_id: replyTo, allow_sending_without_reply: true } }
        : {})
    })
  }

  async getFile(fileId: string, signal?: AbortSignal): Promise<TgFile> {
    return this.call<TgFile>('getFile', { file_id: fileId }, signal)
  }

  /** getFile + the download, at most TELEGRAM_FILE_MAX_BYTES; `signal` aborts both. */
  async fetchFile(fileId: string, signal: AbortSignal): Promise<Uint8Array<ArrayBuffer>> {
    const info = await this.getFile(fileId, signal)
    if ((info.file_size ?? 0) > TELEGRAM_FILE_MAX_BYTES) throw new TelegramFileTooLarge()
    if (typeof info.file_path !== 'string') throw new TelegramNetworkError('no file path')
    return this.download(info.file_path, TELEGRAM_FILE_MAX_BYTES, signal)
  }

  async download(
    filePath: string,
    maxBytes: number,
    signal?: AbortSignal
  ): Promise<Uint8Array<ArrayBuffer>> {
    return this.transport.download(this.token, filePath, maxBytes, within(signal, 60_000))
  }
}
