/** Texts and helpers of connecting Vault to its Worker and of the code for the phone (the pairing code). */
import { randomBytes, toBase64Url } from '@shared/domain/phone/encoding'
import { encodePairingCode } from '@shared/domain/phone/pairing'
import { PHONE_PROTOCOL } from '@shared/domain/phone/protocol'
import type { PhoneKeys } from './keys'

export const UNAVAILABLE_IN_SANDBOX =
  'У «Тестовому режимі» телефон не підключається — вийдіть із нього, щоб публікувати дані.'
export const NOT_SET_UP = 'Спершу налаштуйте сховище'
export const OLD_NOT_WIPED =
  'Не вдалося стерти копію в старому сховищі — її досі можна прочитати старим кодом телефона. Перевірте інтернет і спробуйте ще раз або спершу «Забути» старе сховище.'
export const FORGET_NOT_WIPED =
  'Не вдалося стерти копію в сховищі — Vault поки пам’ятає ключ, яким її можна стерти, і спробує ще раз сам. Щоб забути все одно, натисніть «Забути без стирання»: тоді копію зможе прочитати старий код, доки ви не видалите Worker у Cloudflare.'
export const WIPE_PENDING =
  'Телефон ще від’єднується: Vault забере його записи й зітре стару копію, щойно сховище відповість. Новий код буде після цього.'

/** An installation id: 16 random bytes, base64url. */
export const newInstallId = (): string => toBase64Url(randomBytes(16))

/** Where Vault publishes: the Worker's origin and the owner key it was deployed with. */
export interface PhoneTarget {
  url: string
  owner: string
}

/** The pairing code (QR / text): the address, the read token and the data key — reading only. */
export const pairingCode = (url: string, keys: PhoneKeys): string =>
  encodePairingCode({ v: PHONE_PROTOCOL, url, read: keys.read, key: keys.key, caps: ['read'] })
