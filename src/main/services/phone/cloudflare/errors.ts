/** What a failed Cloudflare request means for the person, in words for the card: what to do next, no token, no ids. */
import type { PhoneCloudAuto } from '@shared/domain/phone/cloud'
import { UserError } from '../../../core/util'
import { CF, CloudflareError, CloudflareNetworkError } from './client'

export const TOKEN_REFUSED =
  'Cloudflare не прийняв токен — можливо, його видалено або скопійовано не повністю. Створіть новий кнопкою «Створити токен» і вставте його сюди.'
export const TOKEN_LACKS =
  'Токенові бракує дозволів. Створіть новий кнопкою «Створити токен» — потрібні дозволи (Workers Scripts і D1) підставляться самі.'
export const NO_ACCOUNT =
  'Токен не бачить жодного акаунта Cloudflare. Створіть його кнопкою «Створити токен» і виберіть свій акаунт.'
export const ACCOUNT_GONE = 'Цей акаунт більше не доступний токену — виберіть інший.'
export const OTHER_ACCOUNT =
  'Сховище Vault уже створено в іншому акаунті Cloudflare, а цей токен його не бачить. Вставте токен того акаунта або спершу приберіть сховище («Скасувати й прибрати», «Видалити сховище») чи забудьте його («Забути без видалення»).'
export const D1_LIMIT =
  'В акаунті Cloudflare вже максимум баз D1. Видаліть непотрібну в панелі Cloudflare (Storage & Databases › D1) і натисніть «Продовжити».'
export const NO_SUBDOMAIN =
  'Не вдалося створити адресу workers.dev. Відкрийте панель Cloudflare › Workers, придумайте піддомен і натисніть «Продовжити».'
export const CF_OFFLINE =
  'Немає зв’язку з Cloudflare — перевірте інтернет і натисніть «Продовжити»: Vault почне з того місця, де зупинився.'
export const CF_BUSY = 'Cloudflare просить зачекати — спробуйте за хвилину.'
export const NEED_TOKEN =
  'Vault не має токена Cloudflare — створіть його кнопкою «Створити токен» і вставте сюди.'
export const NOT_BUILT =
  'У цій збірці немає застосунку для телефона — виконайте npm run build і перезапустіть Vault.'
export const NOT_MANAGED =
  'Це сховище налаштоване не через Vault — оновити чи видалити його звідси не можна.'

export const PART_MISSING =
  'Частини сховища в Cloudflare немає (її видалили в панелі). Натисніть «Оновити сховище» — Vault створить її знову.'

/** The update Vault runs by itself found the Worker, the database or the address gone: it never creates them. */
export class CloudPartMissing extends UserError {
  constructor() {
    super(PART_MISSING)
  }
}

/** True — the token itself is refused: Vault forgets it and asks for a new one. */
export function tokenRefused(e: unknown): boolean {
  return e instanceof CloudflareError && (e.status === 401 || e.has(9109) || e.has(6003))
}

export function cloudflareMessage(e: unknown): string {
  if (e instanceof CloudflareNetworkError) return CF_OFFLINE
  if (!(e instanceof CloudflareError)) return CF_FAILED
  if (tokenRefused(e)) return TOKEN_REFUSED
  if (e.has(CF.d1Limit)) return D1_LIMIT
  if (e.status === 403 || e.has(10000)) return TOKEN_LACKS
  if (e.status === 429) return CF_BUSY
  if (e.status >= 500) return CF_OFFLINE
  return `Cloudflare відмовив${e.codes.length ? ` (код ${e.codes[0]})` : ''}. Натисніть «Продовжити», щоб спробувати ще раз; якщо повториться — подробиці в журналі.`
}

export const CF_FAILED =
  'Не вдалося налаштувати Cloudflare. Натисніть «Продовжити», щоб спробувати ще раз; якщо повториться — подробиці в журналі.'

/** For the log: the kind, the status and Cloudflare's codes only. */
export function cloudflareLogLine(e: unknown): string {
  if (e instanceof CloudflareError) return e.message
  return e instanceof Error ? `${e.name}: ${e.message}` : String(e)
}

/** Why the update Vault runs by itself stopped: `retry` — by itself later; the rest — the person's step. */
export function autoFailure(e: unknown): 'retry' | Exclude<PhoneCloudAuto['reason'], null> {
  if (e instanceof CloudPartMissing) return 'missing'
  const message = e instanceof Error ? e.message : ''
  if (message === CF_OFFLINE || message === CF_BUSY) return 'retry'
  if (message === TOKEN_REFUSED || message === NEED_TOKEN) return 'token'
  if (message === TOKEN_LACKS) return 'permission'
  return 'other'
}
