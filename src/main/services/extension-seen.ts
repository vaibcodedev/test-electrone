/**
 * What the Chrome extension says about itself on every request to the capture server, for «Завершіть оновлення»:
 * `X-Vault-Extension` — its manifest version, `X-Vault-Extension-Reloaded` — the version it last reloaded itself for.
 * Popups from before 0.3.4 send neither. Additive: nothing is refused for these headers or their absence.
 */
import type { IncomingHttpHeaders } from 'http'
import { EXTENSION_VERSION_RE, type ExtensionSeen } from '../core/config-sections'

/** The same report again is written at most this often (the time only says the extension is still in use). */
const REWRITE_MS = 3600_000

function versionHeader(headers: IncomingHttpHeaders, name: string): string | null {
  const v = headers[name]
  return typeof v === 'string' && EXTENSION_VERSION_RE.test(v) ? v : null
}

/**
 * The record after an authorized request, or null when nothing worth writing changed. `ping` — GET /ping: an old popup
 * pings once before reloading itself and once after; while the folder holds `target`, the second ping still without a
 * version means the reload did not reach the new files.
 */
export function nextExtensionSeen(
  prev: ExtensionSeen | null,
  headers: IncomingHttpHeaders,
  target: string | null,
  ping: boolean,
  now: number
): ExtensionSeen | null {
  const version = versionHeader(headers, 'x-vault-extension')
  const reloadedFor = versionHeader(headers, 'x-vault-extension-reloaded')
  const counted = prev && !prev.version && prev.target === target ? prev.legacyPings : 0
  const legacyPings = version ? 0 : Math.min(99, counted + (ping ? 1 : 0))
  const next: ExtensionSeen = { version, reloadedFor, target, legacyPings, at: now }
  const same =
    !!prev &&
    prev.version === version &&
    prev.reloadedFor === reloadedFor &&
    prev.target === target &&
    prev.legacyPings === legacyPings
  return same && now - prev.at < REWRITE_MS ? null : next
}

/** Did the step «Завершіть оновлення» shows change (not only the time)? */
export const seenChanged = (prev: ExtensionSeen | null, next: ExtensionSeen): boolean =>
  !prev ||
  prev.version !== next.version ||
  prev.reloadedFor !== next.reloadedFor ||
  prev.target !== next.target ||
  prev.legacyPings !== next.legacyPings

export interface ExtensionSeenStore {
  section(key: 'extensionSeen'): ExtensionSeen | null
  setSection(key: 'extensionSeen', value: ExtensionSeen | null): void
}

/** After an authorized request: the report is kept; `onChange` — the step it decides changed. */
export function noteExtension(
  store: ExtensionSeenStore,
  headers: IncomingHttpHeaders,
  target: string | null,
  ping: boolean,
  onChange: () => void
): void {
  const prev = store.section('extensionSeen')
  const next = nextExtensionSeen(prev, headers, target, ping, Date.now())
  if (!next) return
  store.setSection('extensionSeen', next)
  if (seenChanged(prev, next)) onChange()
}
