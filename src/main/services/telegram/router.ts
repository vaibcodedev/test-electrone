/**
 * Who may talk to the bot. Only private chats; never other bots or inline-bot messages; edits and channel posts
 * are not even asked for. Before pairing only «/start КОД» does something. After it — only the paired chat and
 * person: anyone else hears one neutral line once, and nothing of theirs is saved. Only «/start» and «/help» are
 * commands: any other text starting with «/» is saved like any text.
 *
 * `route` throws only when `signal` aborted mid-way (Vault stopping the bot): that update is handled again later.
 */
import type { EntityType } from '@shared/entity-types'
import type { IntakeResult } from './intake'
import type { PairingCheck } from './pairing'
import type { TgMessage, TgUpdate } from './types'

export interface RouterDeps {
  paired: () => { chatId: number | null; userId: number | null }
  checkCode: (code: string, chatId: number) => PairingCheck
  pair: (chatId: number, userId: number) => void
  intake: (message: TgMessage, signal: AbortSignal) => Promise<IntakeResult>
  reply: (chatId: number, text: string, replyTo?: number) => Promise<void>
  /** A record was created (`added`) or an existing one got the message's text. */
  saved: (type: EntityType, added: boolean) => void
  now: () => number
}

export const HELP =
  'Надсилайте сюди:\n' +
  '• посилання — збережу в Закладки (текст поруч стане нотаткою до неї);\n' +
  '• будь-який текст — в Ідеї;\n' +
  '• «н: …» — в Нотатки, «ід: …» — в Ідеї, «код: назва» і код з нового рядка — в Сніпети;\n' +
  '• фото, картинку чи PDF до 10 МБ — у Нотатки з файлом (підпис стане назвою).\n' +
  'Не надсилайте паролі й секрети: повідомлення проходять через сервери Telegram.'

export const NOT_PAIRED =
  'Цей чат не підключено до Vault. Відкрийте у Vault «Налаштування → Telegram», натисніть «Отримати код» і надішліть сюди /start з цим кодом.'

export const FOREIGN = 'Це приватний бот.'

const PAIR_REPLY: Record<PairingCheck, string> = {
  ok: `✓ Чат підключено до Vault.\n\n${HELP}`,
  wrong: '✗ Код не підходить. Перевірте його у Vault → «Налаштування → Telegram».',
  expired: '✗ Цей код більше не діє — отримайте новий у Vault → «Налаштування → Telegram».',
  none: NOT_PAIRED
}

/** «/start 123456», «/start@my_bot 123456», «/help» — the only commands. */
const COMMAND = /^\/(start|help)(?:@\w+)?(?:\s+([\s\S]*))?$/i

/** Unpaired chats hear «not connected» at most once a minute; strangers after pairing — once. The list stays small. */
const QUIET_MS = 60_000
const REMEMBER = 200

export class TelegramRouter {
  private readonly answered = new Map<number, number>()

  constructor(private readonly deps: RouterDeps) {}

  async route(update: TgUpdate, signal: AbortSignal): Promise<void> {
    const m = update.message
    if (!m || m.chat?.type !== 'private' || typeof m.chat.id !== 'number') return
    if (!m.from || m.from.is_bot || m.via_bot || m.from.id !== m.chat.id) return
    const { chatId, userId } = this.deps.paired()
    const text = (m.text ?? '').trim()
    const command = COMMAND.exec(text)
    if (chatId === null || userId === null) {
      const code = command?.[1].toLowerCase() === 'start' ? (command[2] ?? '').trim() : text
      if (!/^\d{6}$/.test(code)) return this.once(m.chat.id, NOT_PAIRED, QUIET_MS)
      const result = this.deps.checkCode(code, m.chat.id)
      if (result === 'none') return this.once(m.chat.id, NOT_PAIRED, QUIET_MS)
      if (result === 'ok') this.deps.pair(m.chat.id, m.from.id)
      return this.deps.reply(m.chat.id, PAIR_REPLY[result])
    }
    if (m.chat.id !== chatId || m.from.id !== userId) return this.once(m.chat.id, FOREIGN, Infinity)
    if (command) {
      const start = command[1].toLowerCase() === 'start'
      return this.deps.reply(m.chat.id, start ? `Чат уже підключено.\n\n${HELP}` : HELP)
    }
    const result = await this.deps.intake(m, signal)
    if (result.saved) this.deps.saved(result.saved, result.added)
    await this.deps.reply(m.chat.id, result.reply, m.message_id)
  }

  private async once(chatId: number, text: string, quietMs: number): Promise<void> {
    const now = this.deps.now()
    const last = this.answered.get(chatId)
    if (last !== undefined && now - last < quietMs) return
    if (this.answered.size >= REMEMBER) this.answered.clear()
    this.answered.set(chatId, now)
    await this.deps.reply(chatId, text)
  }
}
