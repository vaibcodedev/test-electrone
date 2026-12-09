/** «Telegram»: links and ideas sent from the phone to a personal bot, which Vault polls while it runs. */

import { z } from 'zod'

/** What @BotFather hands out: «123456789:AA…» (the id, a colon, 30+ letters, digits, «_» and «-»). */
export const TELEGRAM_TOKEN_RE = /^\d+:[\w-]{30,}$/

export const TOKEN_FORMAT_ERROR = 'Не схоже на токен бота — скопіюйте його з @BotFather ще раз'

export const telegramTokenSchema = z.object({
  token: z.string().trim().max(200).regex(TELEGRAM_TOKEN_RE, TOKEN_FORMAT_ERROR)
})
export type TelegramTokenInput = z.input<typeof telegramTokenSchema>

export const telegramEnabledSchema = z.object({ enabled: z.boolean() })
export type TelegramEnabledInput = z.input<typeof telegramEnabledSchema>

/** A pairing code: 6 digits, valid for 10 minutes, at most 5 wrong tries. */
export const TELEGRAM_PAIRING = { digits: 6, ttlMs: 10 * 60_000, attempts: 5 } as const

/** Files from the chat: Telegram lets a bot download up to 20 MB, Vault takes up to 10. */
export const TELEGRAM_FILE_MAX_BYTES = 10 * 1024 * 1024

/**
 * - `off` — not polling (no token, switched off, or not available here). An unpaired bot with a token does poll:
 *   that is how «/start КОД» reaches Vault;
 * - `starting` — the first request is on its way;
 * - `running` — Telegram answered the last request;
 * - `error` — the last request failed (`error` says why and what to do).
 */
export type TelegramState = 'off' | 'starting' | 'running' | 'error'

export interface TelegramPairingCode {
  code: string
  expiresAt: number
}

/** Settings → Telegram. Never the token: only whether one is saved. */
export interface TelegramStatus {
  /** false — the bot can't run in this copy («Тестовий режим»); `unavailable` says why. */
  available: boolean
  unavailable: string | null
  hasToken: boolean
  /** «@name» of the bot without the «@», read by getMe when the token was saved. */
  botUsername: string | null
  enabled: boolean
  paired: boolean
  /** The code waiting for «/start КОД», while it is valid. */
  pairing: TelegramPairingCode | null
  state: TelegramState
  error: string | null
  /** Records added from the chat since Vault started. */
  added: number
  lastAddedAt: number | null
}
