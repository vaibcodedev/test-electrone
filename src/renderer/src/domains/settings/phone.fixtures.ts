/** «Налаштування › Телефон» in its states (stories of the phone card). */
import { PHONE_SECTIONS } from '@shared/domain/phone/snapshot'
import type { PhoneStatus } from '@shared/domain/phone/status'
import { T0 } from '@/lib/storybook/sample-data'

/** «Телефон»: not set up yet — the steps and the Cloudflare token field. */
export const PHONE_NONE: PhoneStatus = {
  available: true,
  unavailable: null,
  configured: false,
  url: null,
  enabled: false,
  sections: [...PHONE_SECTIONS],
  state: 'off',
  error: null,
  conflict: false,
  lastPublishedAt: null,
  lastSize: null,
  pending: false,
  wipePending: false,
  cloud: {
    state: 'none',
    token: false,
    updateAvailable: false,
    step: null,
    bundled: true,
    auto: { state: 'idle', reason: null }
  },
  inbox: { supported: null, applied: 0, rejected: 0, lastAt: null }
}

/** Set up half-way (offline, a limit): «Продовжити» with the saved token. */
export const PHONE_PARTIAL: PhoneStatus = {
  ...PHONE_NONE,
  error: null,
  cloud: { ...PHONE_NONE.cloud, state: 'partial', token: true }
}

export const PHONE_CONNECTED: PhoneStatus = {
  ...PHONE_NONE,
  configured: true,
  url: 'https://vault-phone-k3x9a2q7.vault-m4p8.workers.dev',
  cloud: { ...PHONE_NONE.cloud, state: 'ready', token: true },
  enabled: true,
  sections: PHONE_SECTIONS.filter((s) => s !== 'english' && s !== 'questions'),
  state: 'idle',
  lastPublishedAt: T0 - 3 * 60_000,
  lastSize: 48_200,
  inbox: { supported: true, applied: 12, rejected: 1, lastAt: T0 - 40 * 60_000 }
}

/** This Vault ships a newer phone app: «Оновити сховище». */
export const PHONE_UPDATE: PhoneStatus = {
  ...PHONE_CONNECTED,
  cloud: { ...PHONE_CONNECTED.cloud, updateAvailable: true }
}

/** Set up by hand before Vault could do it itself (npm run phone:setup of the earlier betas). */
export const PHONE_MANUAL: PhoneStatus = {
  ...PHONE_CONNECTED,
  url: 'https://vault-phone.my-name.workers.dev',
  cloud: PHONE_NONE.cloud
}

export const PHONE_OFFLINE: PhoneStatus = {
  ...PHONE_CONNECTED,
  state: 'error',
  error: 'Немає зв’язку зі сховищем — Vault спробує ще раз за кілька хвилин.',
  pending: true
}

export const PHONE_CONFLICT: PhoneStatus = {
  ...PHONE_CONNECTED,
  state: 'error',
  conflict: true,
  lastPublishedAt: null,
  lastSize: null,
  error:
    'За цією адресою вже публікує інша копія Vault (наприклад, встановлена або dev). «Перейняти» зробить публікувальником цю.'
}

/** «Від’єднати» offline: the old copy is still in the cloud, Vault wipes it when it can. */
export const PHONE_WIPE_PENDING: PhoneStatus = {
  ...PHONE_CONNECTED,
  enabled: false,
  state: 'off',
  lastPublishedAt: null,
  lastSize: null,
  wipePending: true
}

export const PHONE_SANDBOX: PhoneStatus = {
  ...PHONE_NONE,
  available: false,
  unavailable:
    'У «Тестовому режимі» телефон не підключається — вийдіть із нього, щоб публікувати дані.'
}
