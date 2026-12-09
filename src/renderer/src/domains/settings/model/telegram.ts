/** Settings → Telegram: which step the card shows and how the bot's state reads. */
import { TELEGRAM_TOKEN_RE, type TelegramStatus } from '@shared/domain/telegram'

export type TelegramStage = 'unavailable' | 'token' | 'pairing' | 'connected'

export function telegramStage(status: TelegramStatus): TelegramStage {
  if (!status.available) return 'unavailable'
  if (!status.hasToken) return 'token'
  return status.paired ? 'connected' : 'pairing'
}

export const TOKEN_MAX = 200

export const isTokenFormat = (value: string): boolean => TELEGRAM_TOKEN_RE.test(value.trim())

export interface StateBadge {
  label: string
  variant: 'success' | 'soft' | 'destructive' | 'warn'
}

/** The badge next to «Приймати повідомлення». */
export function stateBadge(status: TelegramStatus): StateBadge {
  if (!status.enabled) return { label: 'вимкнено', variant: 'soft' }
  switch (status.state) {
    case 'running':
      return { label: 'працює', variant: 'success' }
    case 'starting':
      return { label: 'підключається', variant: 'soft' }
    case 'error':
      return { label: 'помилка', variant: 'destructive' }
    case 'off':
      return { label: 'не запущено', variant: 'warn' }
  }
}

/** «9:05» — minutes and seconds left. */
export function countdownText(ms: number): string {
  const s = Math.max(0, Math.ceil(ms / 1000))
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
}

/** «123 456»: easier to read off the screen and type on the phone. */
export const spacedCode = (code: string): string => `${code.slice(0, 3)} ${code.slice(3)}`

export const botName = (status: Pick<TelegramStatus, 'botUsername'>): string =>
  status.botUsername ? `@${status.botUsername}` : 'боту'
