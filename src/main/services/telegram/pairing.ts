/**
 * «/start КОД»: anyone may find the bot by its name, so the first person to write is not trusted. Vault shows a
 * one-time code (crypto random, 6 digits, 10 minutes); the chat that sends it becomes the bot's only chat. Five
 * wrong tries burn the code. A message written before the code existed never counts (an old queued «/start»).
 */
import { randomInt } from 'crypto'
import { TELEGRAM_PAIRING, type TelegramPairingCode } from '@shared/domain/telegram'

export type PairingCheck = 'ok' | 'wrong' | 'expired' | 'none'

interface Pending extends TelegramPairingCode {
  createdAt: number
  failures: number
}

export class TelegramPairing {
  private pending: Pending | null = null

  constructor(private readonly now: () => number) {}

  start(): TelegramPairingCode {
    const code = String(randomInt(0, 10 ** TELEGRAM_PAIRING.digits)).padStart(
      TELEGRAM_PAIRING.digits,
      '0'
    )
    const at = this.now()
    this.pending = { code, expiresAt: at + TELEGRAM_PAIRING.ttlMs, createdAt: at, failures: 0 }
    return { code, expiresAt: this.pending.expiresAt }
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

  /** `sentAt` — the message's own time (ms): a «/start» queued before the code was made is refused. */
  check(input: string, sentAt: number): PairingCheck {
    const p = this.pending
    if (!p) return 'none'
    if (this.now() > p.expiresAt) {
      this.pending = null
      return 'expired'
    }
    // Five tries over the network make timing useless to an attacker: a plain comparison is enough.
    const same =
      input.trim() === p.code &&
      // Telegram dates are whole seconds: one second of slack for a code sent right after it appeared.
      sentAt >= p.createdAt - 1000
    if (same) {
      this.pending = null
      return 'ok'
    }
    p.failures += 1
    if (p.failures >= TELEGRAM_PAIRING.attempts) {
      this.pending = null
      return 'expired'
    }
    return 'wrong'
  }
}
