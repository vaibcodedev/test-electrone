/** Connecting Vault to the Worker (the setup code) and the code for the phone (the pairing code). */
import { PhoneWriter, type PhoneFetch } from '@shared/domain/phone/client'
import { randomBytes, toBase64Url } from '@shared/domain/phone/encoding'
import { encodePairingCode, type SetupPayload } from '@shared/domain/phone/pairing'
import { PHONE_PROTOCOL } from '@shared/domain/phone/protocol'
import { log } from '../../core/logger'
import { UserError } from '../../core/util'
import { describeFailure, logLine, OFFLINE } from './errors'
import type { PhoneKeys } from './keys'

export const UNAVAILABLE_IN_SANDBOX =
  'У «Тестовому режимі» телефон не підключається — вийдіть із нього, щоб публікувати дані.'
export const NOT_SET_UP = 'Спершу вставте код налаштування'
export const BAD_CODE =
  'Це не код налаштування — скопіюйте весь рядок VAULT-SETUP-1.…, який надрукував npm run phone:setup.'
export const OLD_NOT_WIPED =
  'Не вдалося стерти копію на старій адресі — її досі можна прочитати старим кодом телефона. Перевірте інтернет і спробуйте ще раз або спершу «Забути» сховище.'
export const FORGET_NOT_WIPED =
  'Не вдалося стерти копію в сховищі — Vault поки пам’ятає ключ, яким її можна стерти, і спробує ще раз сам. Щоб забути все одно, натисніть «Забути без стирання»: тоді копію зможе прочитати старий код, доки ви не видалите Worker у Cloudflare.'
export const UNREACHABLE =
  'Не вдалося зв’язатися зі сховищем — перевірте інтернет і спробуйте ще раз.'

/** An installation id: 16 random bytes, base64url. */
export const newInstallId = (): string => toBase64Url(randomBytes(16))

/**
 * The Worker checks the setup code before anything is saved: a refused key, a wrong address or no network — a
 * UserError in plain words. Another copy of Vault publishing there is not an error: `conflict`.
 */
export async function checkSetup(
  fetchFn: PhoneFetch,
  setup: SetupPayload,
  installId: string
): Promise<{ conflict: boolean }> {
  try {
    await new PhoneWriter(fetchFn, setup.url, setup.owner, installId).claim(false)
    return { conflict: false }
  } catch (e) {
    const f = describeFailure(e)
    log.warn('[phone] connect', logLine(e))
    if (!f.conflict) throw new UserError(f.message === OFFLINE ? UNREACHABLE : f.message)
    return { conflict: true }
  }
}

/** The pairing code (QR / text): the address, the read token and the data key — reading only. */
export const pairingCode = (url: string, keys: PhoneKeys): string =>
  encodePairingCode({ v: PHONE_PROTOCOL, url, read: keys.read, key: keys.key, caps: ['read'] })
