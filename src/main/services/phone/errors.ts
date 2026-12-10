/** What a failed request to the Worker means for the person, in words for the card (never a token or an address). */
import { PhoneCryptoError } from '@shared/domain/phone/crypto'
import { PhoneDataError, PhoneHttpError, PhoneNetworkError } from '@shared/domain/phone/client'

export const OFFLINE = 'Немає зв’язку зі сховищем — Vault спробує ще раз за кілька хвилин.'
export const BAD_OWNER =
  'Сховище не прийняло ключ Vault — натисніть «Оновити сховище» або налаштуйте сховище знову.'
export const NOT_CONFIGURED =
  'Сховище ще не має ключа власника — натисніть «Оновити сховище» або налаштуйте сховище знову.'
export const NOT_YET =
  'Сховище ще не відповідає (нова адреса workers.dev оживає кілька хвилин) — Vault спробує ще раз сам.'
export const CONFLICT =
  'За цією адресою вже публікує інша копія Vault (наприклад, встановлена або dev). «Перейняти» зробить публікувальником цю.'
export const TOO_LARGE = 'Копія завелика для телефона — вимкніть частину розділів.'
export const FAILED = 'Не вдалося опублікувати — подробиці в журналі.'

export interface PhoneFailure {
  message: string
  /** Another copy of Vault is the writer. */
  conflict: boolean
  /** Worth trying again by itself later (offline, the server's own trouble). */
  retry: boolean
}

export function describeFailure(e: unknown): PhoneFailure {
  if (e instanceof PhoneNetworkError) return { message: OFFLINE, conflict: false, retry: true }
  if (e instanceof PhoneCryptoError && e.message === 'snapshot too large')
    return { message: TOO_LARGE, conflict: false, retry: false }
  if (e instanceof PhoneHttpError) {
    if (e.code === 'other-writer') return { message: CONFLICT, conflict: true, retry: false }
    if (e.status === 401) return { message: BAD_OWNER, conflict: false, retry: false }
    if (e.code === 'not-configured')
      return { message: NOT_CONFIGURED, conflict: false, retry: false }
    if (e.status === 413) return { message: TOO_LARGE, conflict: false, retry: false }
    // Not the Worker's own answer: its address does not exist yet (or any more).
    if (e.status === 404 && e.code === null)
      return { message: NOT_YET, conflict: false, retry: true }
    if (e.status >= 500 || e.status === 429)
      return { message: OFFLINE, conflict: false, retry: true }
  }
  if (e instanceof PhoneDataError) return { message: FAILED, conflict: false, retry: true }
  return { message: FAILED, conflict: false, retry: false }
}

/** For the log: the kind and the HTTP status only. */
export function logLine(e: unknown): string {
  if (e instanceof PhoneHttpError) return `${e.name} ${e.status} ${e.code ?? ''}`.trim()
  return e instanceof Error ? `${e.name}: ${e.message}` : String(e)
}
