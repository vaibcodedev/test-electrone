/** Which key goes where, the credential as main returns it, secret refs. */

import { z } from 'zod'
import { MAX } from '../limits'
import { idSchema } from '../common'
import {
  CREDENTIAL_COLUMNS,
  CREDENTIAL_SECRET_FIELDS,
  type CredentialKind,
  type CredentialSecretField,
  type DbEngine,
  type FtpProtocol,
  type MailSecurity
} from './kinds'
import { credentialSchemas } from './schemas'

export function isColumnKey(key: string): boolean {
  return (CREDENTIAL_COLUMNS as readonly string[]).includes(key)
}

export function isSecretKey(key: string): key is CredentialSecretField {
  return (CREDENTIAL_SECRET_FIELDS as readonly string[]).includes(key)
}

/** The kind's non-secret extra fields (what goes into the `fields` JSON), read from its schema. */
export function kindFieldKeys(kind: CredentialKind): string[] {
  return Object.keys(credentialSchemas[kind].shape).filter(
    (k) => k !== 'kind' && !isColumnKey(k) && !isSecretKey(k)
  )
}

/** The kind's extra secret fields (2FA, SSH key…), read from its schema. */
export function kindSecretKeys(kind: CredentialKind): CredentialSecretField[] {
  return Object.keys(credentialSchemas[kind].shape).filter(isSecretKey)
}

/** Whether the kind uses a column (url, login, secret): «Інше» has none of them. */
export function kindHas(kind: CredentialKind, key: 'url' | 'login' | 'secret'): boolean {
  return key in credentialSchemas[kind].shape
}

/** A pair as the renderer sees it: the value of a secret one is never sent, only whether it is stored. */
export interface CredentialPair {
  name: string
  value: string
  secret: boolean
  /** Secret pairs: a value is stored. */
  hasValue: boolean
}

/** Non-secret fields of every kind; each credential carries only its kind's ones. */
export interface CredentialFields {
  host?: string
  port?: number | null
  provider?: string
  keyPath?: string
  engine?: DbEngine
  database?: string
  ssl?: boolean
  protocol?: FtpProtocol
  path?: string
  service?: string
  scopes?: string
  expiresAt?: number | null
  domain?: string
  renewAt?: number | null
  security?: MailSecurity
  smtpPort?: number | null
  imapPort?: number | null
  pairs?: CredentialPair[]
}

/** The Finance subscription that pays for the access, as the card shows it. */
export interface CredentialPayment {
  id: string
  title: string
  amount: number
  currency: string
  period: 'monthly' | 'yearly'
  /** false — the client pays it: not in my expenses. */
  ownExpense: boolean
  active: boolean
  /** Next billing day (noon, local); null while the subscription is switched off. */
  nextAt: number | null
}

export interface Credential {
  id: string
  projectId: string | null
  clientId: string | null
  kind: CredentialKind
  label: string
  url: string
  login: string
  /** The main password / key / token is stored. */
  hasSecret: boolean
  notes: string
  fields: CredentialFields
  /** Extra secrets that are stored — names only, never values. */
  secretsSet: CredentialSecretField[]
  subscriptionId: string | null
  payment: CredentialPayment | null
  createdAt: number
  updatedAt: number
}

/** What «Показати» / «Скопіювати» may ask main for: the main secret, an extra one or a secret pair. */
export const credentialSecretRefSchema = z.object({
  id: idSchema,
  field: z.union([
    z.literal('secret'),
    z.enum(CREDENTIAL_SECRET_FIELDS),
    z.object({ pair: z.string().trim().min(1).max(MAX.label) })
  ])
})

export type CredentialSecretRef = z.input<typeof credentialSecretRefSchema>

/** What main copies to the clipboard itself (cleared after 30 s): a secret or the DB string with the password. */
export const credentialCopySchema = z.union([
  credentialSecretRefSchema,
  z.object({ id: idSchema, field: z.literal('connectionWithPassword') })
])

export type CredentialCopy = z.input<typeof credentialCopySchema>

/** Seconds the clipboard keeps a copied secret before main clears it (if it still holds that value). */
export const CLIPBOARD_CLEAR_SECONDS = 30
