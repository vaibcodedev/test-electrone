/** Input schemas of every credential kind. */

import { z } from 'zod'
import { MAX } from '../limits'
import { idSchema, timestampSchema, urlSchema, patchOf } from '../common'
import { isLikelyOtpSecret, OTP_ERROR } from '../../totp'
import {
  DB_ENGINES,
  FTP_PROTOCOLS,
  HOST_ERROR,
  MAIL_SECURITY,
  isLikelyHost,
  type CredentialKind
} from './kinds'

/** A host name is at most 253 characters (RFC 1035); an IP fits too. */
const hostSchema = z.string().trim().max(253).refine(isLikelyHost, HOST_ERROR)

const requiredHost = z.string().trim().min(1).max(253).refine(isLikelyHost, HOST_ERROR)

const portSchema = z.number().int().min(1).max(65_535)

const optionalPort = portSchema.nullable().default(null)

const owner = {
  projectId: idSchema.nullable().default(null),
  clientId: idSchema.nullable().default(null)
}

const base = {
  ...owner,
  label: z.string().trim().min(1).max(MAX.name),
  notes: z.string().max(MAX.note).default('')
}

const login = z.string().trim().max(MAX.line).default('')

/** Plain text on input only; stored encrypted, never returned by list(). */
const password = z.string().max(MAX.secret).default('')

/** A free «назва — значення» pair of the «Інше» kind; a secret one is stored encrypted, like a password. */
export const credentialPairSchema = z.object({
  name: z.string().trim().min(1).max(MAX.label),
  value: z.string().max(MAX.secret).default(''),
  secret: z.boolean().default(false)
})

export type CredentialPairInput = z.input<typeof credentialPairSchema>

/** Up to 30 pairs, names unique: a secret pair is kept by its name when the form leaves its value empty. */
const pairsSchema = z
  .array(credentialPairSchema)
  .max(30)
  .refine(
    (pairs) => new Set(pairs.map((p) => p.name.trim().toLowerCase())).size === pairs.length,
    'Назви полів мають бути різними'
  )

export const credentialSchemas = {
  account: z.object({
    kind: z.literal('account'),
    ...base,
    url: urlSchema.default(''),
    login,
    secret: password,
    /** base32 key or otpauth:// link (2 048 like a URL): Vault shows the current code, never the key. */
    totp: z.string().trim().max(2048).refine(isLikelyOtpSecret, OTP_ERROR).default(''),
    /** A dozen one-time codes fit easily. */
    backupCodes: z.string().max(MAX.short).default('')
  }),
  server: z.object({
    kind: z.literal('server'),
    ...base,
    host: requiredHost,
    port: optionalPort,
    login,
    secret: password,
    /** A private key in PEM (RSA-4096 ≈ 3 300 characters). */
    privateKey: z.string().max(MAX.secret).default(''),
    passphrase: z.string().max(MAX.line).default(''),
    /** Path to the key file on this computer (for «ssh -i»). */
    keyPath: z.string().trim().max(MAX.line).default(''),
    provider: z.string().trim().max(MAX.label).default(''),
    /** Control panel of the provider. */
    url: urlSchema.default('')
  }),
  database: z.object({
    kind: z.literal('database'),
    ...base,
    engine: z.enum(DB_ENGINES),
    host: requiredHost,
    port: optionalPort,
    database: z.string().trim().max(MAX.label).default(''),
    login,
    secret: password,
    ssl: z.boolean().default(false)
  }),
  ftp: z.object({
    kind: z.literal('ftp'),
    ...base,
    protocol: z.enum(FTP_PROTOCOLS).default('sftp'),
    host: requiredHost,
    port: optionalPort,
    login,
    secret: password,
    path: z.string().trim().max(MAX.line).default('')
  }),
  apiKey: z.object({
    kind: z.literal('apiKey'),
    ...base,
    service: z.string().trim().max(MAX.name).default(''),
    /** The key itself: a key without it is not a key. */
    secret: z.string().min(1).max(MAX.secret),
    scopes: z.string().trim().max(MAX.line).default(''),
    expiresAt: timestampSchema.nullable().default(null),
    /** Console / dashboard of the service. */
    url: urlSchema.default('')
  }),
  hosting: z.object({
    kind: z.literal('hosting'),
    ...base,
    /** Control panel. */
    url: urlSchema.default(''),
    login,
    secret: password,
    domain: hostSchema.default(''),
    renewAt: timestampSchema.nullable().default(null)
  }),
  mail: z.object({
    kind: z.literal('mail'),
    ...base,
    host: requiredHost,
    security: z.enum(MAIL_SECURITY).default('ssl'),
    smtpPort: optionalPort,
    imapPort: optionalPort,
    login,
    secret: password
  }),
  other: z.object({
    kind: z.literal('other'),
    ...base,
    pairs: pairsSchema.default([])
  })
} as const

const s = credentialSchemas

/** Create input: the kind decides the fields. Without a kind (older callers) main reads it as 'account'. */
export const credentialInputSchema = z.discriminatedUnion('kind', [
  s.account,
  s.server,
  s.database,
  s.ftp,
  s.apiKey,
  s.hosting,
  s.mail,
  s.other
])

export type CredentialInput = z.input<typeof credentialInputSchema>

export type CredentialKindInput<K extends CredentialKind> = z.input<(typeof credentialSchemas)[K]>

/**
 * Patch of the kind it names (the kind may change: an old «Обліковий запис» that is really a server). Secret
 * fields: left out — unchanged, '' — removed. Built with patchOf: zod 4 `.partial()` would reset other fields.
 */
export const credentialPatchSchema = z.discriminatedUnion('kind', [
  patchOf(s.account).extend({ kind: z.literal('account') }),
  patchOf(s.server).extend({ kind: z.literal('server') }),
  patchOf(s.database).extend({ kind: z.literal('database') }),
  patchOf(s.ftp).extend({ kind: z.literal('ftp') }),
  patchOf(s.apiKey).extend({ kind: z.literal('apiKey') }),
  patchOf(s.hosting).extend({ kind: z.literal('hosting') }),
  patchOf(s.mail).extend({ kind: z.literal('mail') }),
  patchOf(s.other).extend({ kind: z.literal('other') })
])

export type CredentialPatch = z.input<typeof credentialPatchSchema>
