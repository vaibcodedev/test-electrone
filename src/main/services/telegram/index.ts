/**
 * «Telegram»: a personal bot brings links, ideas, notes, code and files from the phone. No server and no open
 * port: Vault polls Telegram while it runs. The token lives encrypted in config secrets and never leaves main
 * (status says only whether it is saved); the paired chat is set only by «/start КОД».
 *
 * `mode`: `live` — the real thing; `quiet` — automated runs of an unpackaged build: requests go to a pretend
 * Telegram and polling never starts; `off` — «Тестовий режим»: nothing works, the card says why.
 *
 * Starts and stops go through PollRunner (one after another, the old loop finished first); a loop writes its
 * offset only while the token it polls is still the saved one.
 */
import type { TelegramApi } from '@shared/api'
import type { EntityType } from '@shared/entity-types'
import {
  telegramEnabledSchema,
  telegramTokenSchema,
  type TelegramPairingCode,
  type TelegramState,
  type TelegramStatus
} from '@shared/domain/telegram'
import type { TelegramConfig } from '../../core/config-shape'
import { log } from '../../core/logger'
import { now as clock, UserError } from '../../core/util'
import { TelegramClient } from './client'
import { TelegramIntake, type IntakeApi } from './intake'
import { TelegramPairing } from './pairing'
import { abortableSleep, TelegramPoller, type PollerDeps } from './poller'
import { TelegramRouter } from './router'
import { PollRunner } from './runner'
import { TelegramApiError, type TelegramTransport } from './transport'
import type { IncomingFile } from './incoming-file'

const TOKEN_KEY = 'telegram:token'

export const UNAVAILABLE_IN_SANDBOX =
  'У «Тестовому режимі» бот не працює — вийдіть із нього, щоб підключити Telegram.'

const FOREIGN_MACHINE = 'Токен зашифровано на іншому комп’ютері — вставте його знову.'

/** The slice of ConfigStore the service needs (ConfigStore implements it). */
export interface TelegramStore {
  readonly telegram: TelegramConfig
  updateTelegram(patch: Partial<TelegramConfig>): TelegramConfig
  secret(key: string): string | null
  setSecret(key: string, value: string | null): void
}

export interface TelegramDeps {
  store: TelegramStore
  secrets: { encrypt(plain: string): string; decrypt(stored: string): string }
  transport: TelegramTransport
  api: () => IntakeApi
  mode: 'live' | 'quiet' | 'off'
  /** Records were added or changed (data:changed for the windows). */
  changed: (types: EntityType[]) => void
  /** The status changed (telegram:status for the Settings card). */
  emit: (status: TelegramStatus) => void
  now?: () => number
  sleep?: PollerDeps['sleep']
}

export class TelegramService {
  private readonly now: () => number
  private readonly pairing: TelegramPairing
  private readonly router: TelegramRouter
  private readonly runner = new PollRunner(() => this.createPoller())
  private state: TelegramState = 'off'
  private error: string | null = null
  private added = 0
  private lastAddedAt: number | null = null

  constructor(private readonly deps: TelegramDeps) {
    this.now = deps.now ?? clock
    this.pairing = new TelegramPairing(this.now)
    const intake = new TelegramIntake({
      api: deps.api,
      download: (file, signal) => this.download(file, signal),
      now: this.now,
      sleep: deps.sleep ?? abortableSleep
    })
    this.router = new TelegramRouter({
      paired: () => this.deps.store.telegram,
      checkCode: (code, chatId) => this.pairing.check(code, chatId),
      pair: (chatId, userId) => {
        this.deps.store.updateTelegram({ chatId, userId })
        this.emit()
      },
      intake: (m, signal) => intake.handle(m, signal),
      reply: (chatId, text, replyTo) => this.reply(chatId, text, replyTo),
      saved: (type, added) => {
        if (added) {
          this.added += 1
          this.lastAddedAt = this.now()
        }
        this.deps.changed([type])
        this.emit()
      },
      now: this.now
    })
  }

  /** The saved token; null — none, or it can't be decrypted on this computer (then the error says so). */
  private token(): string | null {
    const stored = this.deps.store.secret(TOKEN_KEY)
    if (!stored) return null
    try {
      return this.deps.secrets.decrypt(stored) || null
    } catch {
      return null
    }
  }

  private client(): TelegramClient | null {
    const token = this.token()
    return token ? new TelegramClient(this.deps.transport, token) : null
  }

  status(): TelegramStatus {
    const cfg = this.deps.store.telegram
    const hasToken = this.deps.store.secret(TOKEN_KEY) !== null
    const unreadable = hasToken && this.token() === null
    const available = this.deps.mode !== 'off'
    return {
      available,
      unavailable: available ? null : UNAVAILABLE_IN_SANDBOX,
      hasToken,
      botUsername: cfg.botUsername,
      enabled: cfg.enabled,
      paired: cfg.chatId !== null && cfg.userId !== null,
      pairing: this.pairing.current(),
      state: unreadable ? 'error' : this.state,
      error: unreadable ? FOREIGN_MACHINE : this.error,
      added: this.added,
      lastAddedAt: this.lastAddedAt
    }
  }

  private emit(): void {
    this.deps.emit(this.status())
  }

  /** (Re)starts polling when everything is in place (the container calls it once the database is open). */
  start(): Promise<void> {
    this.state = 'off'
    this.error = null
    return this.runner.restart()
  }

  /**
   * Stops polling: the request in flight and a download are aborted, the message in hand is finished. Waits at most
   * `waitMs` for that (quitting must not hang on a slow network).
   */
  stop(waitMs = Infinity): Promise<void> {
    this.state = 'off'
    this.error = null
    return this.runner.stop(waitMs)
  }

  /** A fresh poll loop for the saved token; null — nothing to poll (off, no token, not live). */
  private createPoller(): TelegramPoller | null {
    const token =
      this.deps.mode === 'live' && this.deps.store.telegram.enabled ? this.token() : null
    if (!token) return null
    const poller: TelegramPoller = new TelegramPoller({
      client: new TelegramClient(this.deps.transport, token),
      offset: {
        get: () => this.deps.store.telegram.offset,
        // Another bot's token meanwhile: this offset is not its own.
        set: (offset) => {
          if (this.token() === token) this.deps.store.updateTelegram({ offset })
        }
      },
      handle: (update, signal) => this.router.route(update, signal),
      // A stopped poller's last «off» must not overwrite the state of the one that replaced it.
      state: (state, error) => {
        if (this.runner.current() === poller) this.setState(state, error)
      },
      sleep: this.deps.sleep
    })
    return poller
  }

  /** A message from the chat is being handled now: quitting gives it a moment before the database closes. */
  get busy(): boolean {
    return this.runner.busy
  }

  /** Tests: every start / stop asked so far is done and the current poll loop has ended. */
  async idle(): Promise<void> {
    await this.runner.idle()
  }

  private setState(state: TelegramState, error: string | null): void {
    if (state === this.state && error === this.error) return
    this.state = state
    this.error = error
    this.emit()
  }

  private async reply(chatId: number, text: string, replyTo?: number): Promise<void> {
    try {
      await this.client()?.sendMessage(chatId, text, replyTo)
    } catch (e) {
      log.warn('[telegram] sendMessage', e instanceof Error ? e.message : String(e))
    }
  }

  private async download(
    file: IncomingFile,
    signal: AbortSignal
  ): Promise<Uint8Array<ArrayBuffer>> {
    const client = this.client()
    if (!client) throw new UserError('бота вимкнено')
    return client.fetchFile(file.fileId, signal)
  }

  private ensureAvailable(): void {
    if (this.deps.mode === 'off') throw new UserError(UNAVAILABLE_IN_SANDBOX)
  }

  async saveToken(input: unknown): Promise<TelegramStatus> {
    this.ensureAvailable()
    const { token } = telegramTokenSchema.parse(input)
    let me: { username: string | null }
    try {
      me = await new TelegramClient(this.deps.transport, token).getMe()
    } catch (e) {
      log.warn('[telegram] getMe', e instanceof Error ? e.message : String(e))
      if (e instanceof TelegramApiError && (e.status === 401 || e.status === 404))
        throw new UserError('Telegram не впізнав токен — скопіюйте його з @BotFather повністю')
      throw new UserError(
        'Не вдалося зв’язатися з Telegram — перевірте інтернет і спробуйте ще раз'
      )
    }
    // The old loop finishes first: its last offset is written before the token changes.
    await this.stop()
    const same = this.token() === token
    this.pairing.cancel()
    this.deps.store.setSecret(TOKEN_KEY, this.deps.secrets.encrypt(token))
    // Another bot: its chat, offset and name are not this one's.
    this.deps.store.updateTelegram({
      enabled: true,
      botUsername: me.username,
      ...(same ? {} : { chatId: null, userId: null, offset: null })
    })
    await this.start()
    this.emit()
    return this.status()
  }

  async removeToken(): Promise<TelegramStatus> {
    await this.stop()
    this.pairing.cancel()
    this.deps.store.setSecret(TOKEN_KEY, null)
    this.deps.store.updateTelegram({ chatId: null, userId: null, offset: null, botUsername: null })
    this.emit()
    return this.status()
  }

  /** A new code; the bot is switched on as well — a code nobody receives would be a dead end. */
  async startPairing(): Promise<TelegramPairingCode> {
    this.ensureAvailable()
    if (!this.token()) throw new UserError('Спершу збережіть токен бота')
    if (this.status().paired) throw new UserError('Чат уже підключено — спершу відв’яжіть його')
    const code = this.pairing.start()
    if (!this.deps.store.telegram.enabled || !this.runner.current()) {
      this.deps.store.updateTelegram({ enabled: true })
      await this.start()
    }
    this.emit()
    return code
  }

  unpair(): TelegramStatus {
    this.pairing.cancel()
    this.deps.store.updateTelegram({ chatId: null, userId: null })
    this.emit()
    return this.status()
  }

  async setEnabled(input: unknown): Promise<TelegramStatus> {
    const { enabled } = telegramEnabledSchema.parse(input)
    this.deps.store.updateTelegram({ enabled })
    await (enabled ? this.start() : this.stop())
    this.emit()
    return this.status()
  }

  api(): TelegramApi {
    return {
      status: async () => this.status(),
      saveToken: (input) => this.saveToken(input),
      removeToken: () => this.removeToken(),
      startPairing: () => this.startPairing(),
      unpair: async () => this.unpair(),
      setEnabled: (input) => this.setEnabled(input)
    }
  }
}
