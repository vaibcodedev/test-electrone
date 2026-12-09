/** Settings → Telegram: the personal bot that brings links and ideas from the phone. */

import type {
  TelegramEnabledInput,
  TelegramPairingCode,
  TelegramStatus,
  TelegramTokenInput
} from '../domain/telegram'

export interface TelegramApi {
  status(): Promise<TelegramStatus>
  /** Checks the token with Telegram (getMe) and saves it encrypted; a new token forgets the paired chat. */
  saveToken(input: TelegramTokenInput): Promise<TelegramStatus>
  /** Stops the bot and erases the token and the paired chat. */
  removeToken(): Promise<TelegramStatus>
  /** A fresh one-time code for «/start КОД» (the previous one stops working). */
  startPairing(): Promise<TelegramPairingCode>
  /** Forgets the paired chat: the bot accepts nothing until it is paired again. */
  unpair(): Promise<TelegramStatus>
  setEnabled(input: TelegramEnabledInput): Promise<TelegramStatus>
}
