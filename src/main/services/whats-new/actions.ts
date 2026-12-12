/**
 * «Завершіть оновлення»: the steps an update of Vault brings along, each with its state as Vault itself sees it — the
 * person never ticks anything. Pure: the service hands in what it read (tests/unit/whats-new.test.ts).
 */
import type { PhoneCloudStatus } from '@shared/domain/phone/cloud'
import type { AfterUpdateAction } from '@shared/domain/whats-new'
import type { ExtensionSeen } from '../../core/config-sections'

/** «0.3.10» > «0.3.9»: manifest versions are 1–4 dot-separated integers (extension/shared.js isNewerVersion). */
export function newerManifest(candidate: string, current: string): boolean {
  const a = candidate.split('.').map(Number)
  const b = current.split('.').map(Number)
  if (a.some((n) => !Number.isInteger(n)) || b.some((n) => !Number.isInteger(n))) return false
  for (let i = 0; i < Math.max(a.length, b.length); i++) {
    const d = (a[i] ?? 0) - (b[i] ?? 0)
    if (d) return d > 0
  }
  return false
}

/** An extension not heard from for this long is not counted as used. */
export const EXTENSION_IN_USE_MS = 60 * 24 * 3600_000

export const PHONE_TITLE = 'Сховище для телефона'
export const EXTENSION_TITLE = 'Розширення для Chrome'

const PHONE_NOTE =
  'На телефоні з’явиться «Є оновлення» — натисніть «Перезапустити». Якщо напису немає, закрийте застосунок на телефоні повністю й відкрийте знову.'

const PHONE_SETTINGS = '/settings#phone'

/** The storage for the phone, while it is the one Vault created and publishes to; null — nothing to show. */
export function phoneAction(cloud: PhoneCloudStatus): AfterUpdateAction | null {
  if (cloud.state !== 'ready') return null
  const base = { id: 'phone', title: PHONE_TITLE, note: PHONE_NOTE } as const
  if (!cloud.updateAvailable)
    return { ...base, state: 'done', text: 'Оновлено: на телефон піде нова версія застосунку.' }
  const { state, reason } = cloud.auto
  if (state === 'retry')
    return {
      ...base,
      state: 'working',
      text: 'Немає зв’язку з Cloudflare — Vault спробує ще раз сам.'
    }
  if (state !== 'failed')
    return { ...base, state: 'working', text: 'Vault оновлює його сам — нічого робити не треба.' }
  const open = { label: 'Відкрити налаштування', route: PHONE_SETTINGS }
  switch (reason) {
    case 'token':
      return {
        ...base,
        state: 'action',
        text: 'Cloudflare не прийняв збережений токен або його немає. Вставте новий у картці «Телефон» — Vault оновить сховище.',
        button: { label: 'Вставити токен', route: PHONE_SETTINGS }
      }
    case 'permission':
      return {
        ...base,
        state: 'action',
        text: 'Токенові бракує дозволів. Створіть новий кнопкою «Створити токен» у картці «Телефон» і вставте його.',
        button: open
      }
    case 'newer':
      return {
        ...base,
        state: 'action',
        text: 'Сховище вже оновила новіша копія Vault, тож ця сама його не змінює. Якщо телефон працює, нічого робити не треба; щоб поставити версію цієї копії, натисніть у картці «Телефон» «Оновити сховище».',
        button: open
      }
    case 'missing':
      return {
        ...base,
        state: 'action',
        text: 'Частину сховища видалили в панелі Cloudflare. Натисніть у картці «Телефон» «Оновити сховище» — Vault створить її знову.',
        button: open
      }
    default:
      return {
        ...base,
        state: 'action',
        text: 'Не вдалося оновити автоматично. Натисніть у картці «Телефон» «Оновити сховище» — якщо не вийде, там буде причина.',
        button: open
      }
  }
}

/**
 * The paired extension against the version in Vault's folder (`target`). An old popup reloads itself into the new
 * files the moment it is opened; one Chrome loads from another folder cannot, and says so: it reported reloading for
 * `target` and is still older, or — a popup too old to report itself — pinged again after its reload.
 */
export function extensionAction(
  target: string | null,
  seen: ExtensionSeen | null
): AfterUpdateAction | null {
  if (!target) return null
  const base = { id: 'extension', title: EXTENSION_TITLE } as const
  if (seen?.version && !newerManifest(target, seen.version))
    return { ...base, state: 'done', text: `Оновлено до версії ${seen.version}.` }
  const stale = seen?.version
    ? seen.reloadedFor === target
    : !!seen && seen.target === target && seen.legacyPings >= 2
  if (stale)
    return {
      ...base,
      state: 'action',
      text: 'Chrome завантажує розширення з іншої папки, тому нова версія до нього не доходить. Встановіть його заново з папки Vault.',
      button: { label: 'Встановити розширення', route: '/settings#extension' }
    }
  return {
    ...base,
    state: 'waiting',
    text: 'Розширення оновиться, коли ви відкриєте його в Chrome.'
  }
}

/** At the update: the extension is in use (paired, or heard from lately) and older than the one Vault ships. */
export function extensionNeedsUpdate(
  shipped: string | null,
  seen: ExtensionSeen | null,
  paired: number,
  now: number
): boolean {
  if (!shipped) return false
  const used = paired > 0 || (!!seen && now - seen.at < EXTENSION_IN_USE_MS)
  return used && (!seen?.version || newerManifest(shipped, seen.version))
}
