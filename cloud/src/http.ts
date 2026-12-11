/**
 * Responses and security headers of the Worker. Every answer — the API and the phone app's files — goes out with a
 * strict CSP and no CORS headers at all: only the app served from this same address can call the API, and the API
 * takes tokens in a header, never cookies.
 */
import type { PhoneErrorCode } from '../../src/shared/domain/phone/protocol'

/**
 * The phone app (built into the assets folder) may load only its own files: no inline scripts or styles, no other
 * hosts. The camera is allowed for this origin only (the QR scanner).
 */
export const APP_CSP = [
  "default-src 'none'",
  "script-src 'self'",
  "style-src 'self'",
  "img-src 'self' data: blob:",
  "font-src 'self'",
  "connect-src 'self'",
  "manifest-src 'self'",
  "worker-src 'self'",
  "media-src 'self' blob: mediastream:",
  "base-uri 'none'",
  "form-action 'none'",
  "frame-ancestors 'none'",
  "object-src 'none'"
].join('; ')

const API_CSP = "default-src 'none'; frame-ancestors 'none'"

const COMMON: Record<string, string> = {
  'x-content-type-options': 'nosniff',
  'referrer-policy': 'no-referrer',
  'x-frame-options': 'DENY',
  'strict-transport-security': 'max-age=31536000; includeSubDomains',
  'cross-origin-opener-policy': 'same-origin',
  'cross-origin-resource-policy': 'same-origin',
  'permissions-policy':
    'camera=(self), microphone=(), geolocation=(), payment=(), usb=(), bluetooth=()'
}

/** Copies the response with the security headers set (asset responses have immutable headers). */
export function secured(res: Response, api: boolean): Response {
  const out = new Response(res.body, res)
  for (const [k, v] of Object.entries(COMMON)) out.headers.set(k, v)
  out.headers.set('content-security-policy', api ? API_CSP : APP_CSP)
  if (api) out.headers.set('cache-control', 'no-store')
  out.headers.delete('access-control-allow-origin')
  return out
}

export const ok = (body: unknown = { ok: true }, status = 200): Response =>
  secured(Response.json(body, { status }), true)

export const text = (body: string): Response =>
  secured(new Response(body, { headers: { 'content-type': 'text/plain; charset=utf-8' } }), true)

const STATUS: Record<PhoneErrorCode, number> = {
  unauthorized: 401,
  'not-configured': 503,
  'other-writer': 409,
  'bad-request': 400,
  'not-found': 404,
  'too-large': 413,
  incomplete: 409,
  'method-not-allowed': 405,
  'inbox-full': 409
}

export const fail = (error: PhoneErrorCode): Response =>
  secured(Response.json({ error }, { status: STATUS[error] }), true)

const JSON_MAX = 4096

/** A body of at most `max` characters; null — bigger (or a declared length above it). */
export async function body(request: Request, max: number): Promise<string | null> {
  const declared = Number(request.headers.get('content-length') ?? '0')
  if (declared > max * 4) return null
  const t = await request.text()
  return t.length > max ? null : t
}

export async function jsonBody(
  request: Request,
  max = JSON_MAX
): Promise<Record<string, unknown> | null> {
  const t = await body(request, max)
  if (t === null) return null
  try {
    const v: unknown = JSON.parse(t)
    return v && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, unknown>) : null
  } catch {
    return null
  }
}
