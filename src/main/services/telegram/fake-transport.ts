/**
 * A pretend Telegram for e2e and screenshots of an unpackaged build (VAULT_NO_NOTIFY / VAULT_FAKE_LINK_META): not a
 * single request leaves the computer. getMe answers «vault_test_bot» for any token except one whose id is 401
 * («401:…» — revoked), getUpdates never has anything new, sendMessage is accepted, files never download.
 */
import { TelegramNetworkError, type TelegramReply, type TelegramTransport } from './transport'

const ok = (result: unknown): TelegramReply => ({ status: 200, body: { ok: true, result } })

/** Resolves when the request is aborted: a long poll with nothing new. */
const idle = (signal: AbortSignal): Promise<TelegramReply> =>
  new Promise((resolve) => {
    if (signal.aborted) resolve(ok([]))
    else signal.addEventListener('abort', () => resolve(ok([])), { once: true })
  })

export const fakeTelegramTransport: TelegramTransport = {
  async call(token, method, _params, signal) {
    if (token.startsWith('401:'))
      return { status: 401, body: { ok: false, error_code: 401, description: 'Unauthorized' } }
    switch (method) {
      case 'getMe':
        return ok({
          id: Number(token.split(':')[0]) || 1,
          is_bot: true,
          username: 'vault_test_bot'
        })
      case 'getUpdates':
        return idle(signal)
      case 'sendMessage':
        return ok({ message_id: 1, date: 0, chat: { id: 1, type: 'private' } })
      default:
        return ok(true)
    }
  },
  async download() {
    throw new TelegramNetworkError('no files in the pretend Telegram')
  }
}
