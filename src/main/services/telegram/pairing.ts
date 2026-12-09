/**
 * «/start КОД»: anyone may find the bot by its name, so the first person to write is not trusted. Vault shows a
 * one-time code (crypto random, 6 digits, 10 minutes); the chat that sends it becomes the bot's only chat.
 *
 * Wrong tries are counted per chat: five from one chat lock that chat out of this code, but a stranger can't burn
 * the owner's code. All chats together get TOTAL_ATTEMPTS tries, then the code is gone (no brute force through many
 * accounts). The message's own date is not compared with this computer's clock: a clock a minute off would refuse
 * the right code.
 */
import { randomInt } from 'crypto'
import { TELEGRAM_PAIRING, type TelegramPairingCode } from '@shared/domain/telegram'

export type PairingCheck = 'ok' | 'wrong' | 'expired' | 'none'

/** Wrong tries of every chat together before the code is burned. */
export const TOTAL_ATTEMPTS = 50

interface Pending extends TelegramPairingCode {
  failures: Map<number, number>
  total: number
}

export class TelegramPairing {
  private pending: Pending | null = null

  constructor(private readonly now: () => number) {}

  start(): TelegramPairingCode {
    const code = String(randomInt(0, 10 ** TELEGRAM_PAIRING.digits)).padStart(
      TELEGRAM_PAIRING.digits,
      '0'
    )
    const expiresAt = this.now() + TELEGRAM_PAIRING.ttlMs
    this.pending = { code, expiresAt, failures: new Map(), total: 0 }
    return { code, expiresAt }
  }

  /** The code on screen while it is valid. */
  current(): TelegramPairingCode | null {
    const p = this.pending
    if (!p) return null
    if (this.now() > p.expiresAt) {
      this.pending = null
      return null
    }
    return { code: p.code, expiresAt: p.expiresAt }
  }

  cancel(): void {
    this.pending = null
  }

  /** `chatId` — who sent it: its own wrong tries are counted. */
  check(input: string, chatId: number): PairingCheck {
    const p = this.pending
    if (!p) return 'none'
    if (this.now() > p.expiresAt) {
      this.pending = null
      return 'expired'
    }
    const tries = p.failures.get(chatId) ?? 0
    if (tries >= TELEGRAM_PAIRING.attempts) return 'expired'
    // Limited tries over the network make timing useless to an attacker: a plain comparison is enough.
    if (input.trim() === p.code) {
      this.pending = null
      return 'ok'
    }
    p.failures.set(chatId, tries + 1)
    p.total += 1
    if (p.total >= TOTAL_ATTEMPTS) {
      this.pending = null
      return 'expired'
    }
    return tries + 1 >= TELEGRAM_PAIRING.attempts ? 'expired' : 'wrong'
  }
}
