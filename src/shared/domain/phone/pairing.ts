/**
 * The pairing code of «Телефон», «VAULT-PHONE-1.<base64url(JSON)>» — shown by Vault on request (QR or text): the
 * address, the read token and the data key. The phone keeps it; it can read and decrypt the snapshot, never write it.
 */
import { z } from 'zod'
import { fromBase64Url, fromUtf8, toBase64Url, utf8 } from './encoding'
import { PHONE_PROTOCOL, TOKEN_RE } from './protocol'

export const PAIRING_PREFIX = 'VAULT-PHONE-1'

/**
 * What the phone may do with the pairing code. Adding from the phone needs no capability here: the read token also
 * appends to the inbox, and the key comes inside the snapshot (protocol.ts) — an older phone app would refuse a code
 * with a value it does not know.
 */
export const PHONE_CAPS = ['read'] as const
export type PhoneCap = (typeof PHONE_CAPS)[number]

const LOCAL_HOSTS = new Set(['localhost', '127.0.0.1', '[::1]'])

/**
 * The Worker's address reduced to its origin: https only (http — just localhost, for `wrangler dev`); a path, a
 * query, a login in the URL — refused.
 */
export function phoneOrigin(raw: string): string | null {
  let url: URL
  try {
    url = new URL(raw.trim())
  } catch {
    return null
  }
  const local = url.protocol === 'http:' && LOCAL_HOSTS.has(url.hostname)
  if (url.protocol !== 'https:' && !local) return null
  if (url.username || url.password || url.search || url.hash) return null
  if (url.pathname !== '/' && url.pathname !== '') return null
  return url.origin
}

const originSchema = z
  .string()
  .max(300)
  .transform((s, ctx) => {
    const origin = phoneOrigin(s)
    if (!origin) ctx.addIssue({ code: 'custom', message: 'bad address' })
    return origin ?? ''
  })

const token = z.string().regex(TOKEN_RE)

export const pairingPayloadSchema = z.object({
  v: z.literal(PHONE_PROTOCOL),
  url: originSchema,
  read: token,
  key: token,
  caps: z.array(z.enum(PHONE_CAPS)).min(1).max(8)
})
export type PairingPayload = z.output<typeof pairingPayloadSchema>

function encode(prefix: string, payload: object): string {
  return `${prefix}.${toBase64Url(utf8(JSON.stringify(payload)))}`
}

function decode<T>(prefix: string, schema: z.ZodType<T>, code: string): T | null {
  const text = code.replace(/\s+/g, '')
  if (!text.startsWith(`${prefix}.`) || text.length > 2000) return null
  try {
    const parsed = schema.safeParse(
      JSON.parse(fromUtf8(fromBase64Url(text.slice(prefix.length + 1))))
    )
    return parsed.success ? parsed.data : null
  } catch {
    return null
  }
}

export const encodePairingCode = (p: PairingPayload): string => encode(PAIRING_PREFIX, p)

/** What the phone's scanner or text field calls; null — not a Vault pairing code. */
export const decodePairingCode = (code: string): PairingPayload | null =>
  decode(PAIRING_PREFIX, pairingPayloadSchema, code)
