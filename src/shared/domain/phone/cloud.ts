/**
 * «Телефон» on the person's own Cloudflare, set up from Vault: they make an API token on a pre-filled Cloudflare page,
 * paste it into Settings › Телефон, and Vault creates the D1 database, uploads the Worker with the phone app and
 * connects to it. What the card sends and shows — never the token after it was sent.
 */
import { z } from 'zod'

export const CLOUDFLARE_SIGNUP_URL = 'https://dash.cloudflare.com/sign-up'

/**
 * The least the token needs: Workers Scripts (upload the Worker, its files and secret, the workers.dev address) and
 * D1 (the database), both Edit. Keys as documented for token template URLs.
 */
export const CLOUDFLARE_TOKEN_PERMISSIONS = [
  { key: 'workers_scripts', type: 'edit' },
  { key: 'd1', type: 'edit' }
] as const

/**
 * The token page pre-filled with those permissions (an account-owned token: it sees one account only). The person
 * still confirms it in Cloudflare — the page only fills the form in.
 */
export const CLOUDFLARE_TOKEN_URL =
  'https://dash.cloudflare.com/?to=/:account/api-tokens' +
  `&permissionGroupKeys=${encodeURIComponent(JSON.stringify(CLOUDFLARE_TOKEN_PERMISSIONS))}` +
  `&name=${encodeURIComponent('Vault — телефон')}`

/** A Cloudflare API token as pasted: letters, digits, `-`, `_` (and `.` for future formats). */
export const CLOUDFLARE_TOKEN_RE = /^[A-Za-z0-9_.-]{30,300}$/
export const CLOUDFLARE_ACCOUNT_RE = /^[0-9a-f]{32}$/

export const phoneCloudSetupSchema = z
  .object({
    /** A new token; absent — the saved one (continuing, or choosing the account). */
    token: z.string().trim().regex(CLOUDFLARE_TOKEN_RE).optional(),
    /** The account to use when the token sees several. */
    accountId: z.string().regex(CLOUDFLARE_ACCOUNT_RE).optional()
  })
  .default({})
export type PhoneCloudSetupInput = z.input<typeof phoneCloudSetupSchema>

export const phoneCloudTokenSchema = z
  .object({ token: z.string().trim().regex(CLOUDFLARE_TOKEN_RE).optional() })
  .default({})
export type PhoneCloudTokenInput = z.input<typeof phoneCloudTokenSchema>

export interface PhoneCloudAccount {
  id: string
  name: string
}

/**
 * What Vault is doing in Cloudflare now (the card shows it on the button):
 * account → database → schema → address → files → worker → connect; `remove` — deleting the storage.
 */
export type PhoneCloudStep =
  'account' | 'database' | 'schema' | 'address' | 'files' | 'worker' | 'connect' | 'remove'

export interface PhoneCloudStatus {
  /**
   * - `none` — this Vault did not create the storage (none at all, or one set up by hand);
   * - `partial` — started and stopped half-way: «Продовжити» picks it up where it stopped;
   * - `ready` — created by Vault: it can update and delete it.
   */
  state: 'none' | 'partial' | 'ready'
  /** A token is saved (encrypted); without it updating and deleting ask for a new one. */
  token: boolean
  /** This Vault ships a newer Worker or phone app than the one deployed: «Оновити сховище». */
  updateAvailable: boolean
  step: PhoneCloudStep | null
  /** The phone app and the Worker are part of this build (a dev checkout needs `npm run build` first). */
  bundled: boolean
  /** The update Vault runs by itself after an update of Vault. */
  auto: PhoneCloudAuto
}

/**
 * «Оновити сховище» done by Vault itself, with the saved token, after an update of Vault: `running`; `retry` — no
 * network or Cloudflare busy, tried again later; `done`; `failed` — only the person can fix it (`reason`: no token or a
 * refused one, the token lacks a permission, a part of the storage is gone, anything else; `newer` — the storage was
 * updated by a newer copy of Vault (or one of the same version), and this one never puts its own over it by itself:
 * only «Оновити сховище» does); `idle` — nothing to do.
 */
export interface PhoneCloudAuto {
  state: 'idle' | 'running' | 'retry' | 'done' | 'failed'
  reason: 'token' | 'permission' | 'missing' | 'newer' | 'other' | null
}

/** `accounts` — the token sees several accounts and none was chosen yet: the card asks which one. */
export interface PhoneCloudResult {
  accounts: PhoneCloudAccount[] | null
}
