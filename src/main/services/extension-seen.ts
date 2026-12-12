/**
 * What the Chrome extension says about itself on every request to the capture server, for «Завершіть оновлення»:
 * `X-Vault-Extension` — its manifest version, `X-Vault-Extension-Reloaded` — the version it last reloaded itself for,
 * `X-Vault-Extension-Instance` — this copy's own id (Chrome and Edge, or two profiles, load the same extension with the
 * same id: each keeps its own report instead of taking turns over one). Popups from before 0.3.4 send none, from before
 * 0.3.5 no instance. Additive: nothing is refused for these headers or their absence.
 */
import type { IncomingHttpHeaders } from 'http'
import {
  EXTENSION_INSTANCE_RE,
  EXTENSION_INSTANCES_MAX,
  EXTENSION_VERSION_RE,
  type ExtensionReport,
  type ExtensionSeen
} from '../core/config-sections'

/** The same report again is written at most this often (the time only says the extension is still in use). */
const REWRITE_MS = 3600_000

function header(headers: IncomingHttpHeaders, name: string, re: RegExp): string | null {
  const v = headers[name]
  return typeof v === 'string' && re.test(v) ? v : null
}

const sameReport = (a: ExtensionReport | null | undefined, b: ExtensionReport): boolean =>
  !!a &&
  a.version === b.version &&
  a.reloadedFor === b.reloadedFor &&
  a.target === b.target &&
  a.legacyPings === b.legacyPings

/** A copy's report after this request, from its previous one. */
function report(
  prev: ExtensionReport | null | undefined,
  headers: IncomingHttpHeaders,
  target: string | null,
  ping: boolean,
  now: number
): ExtensionReport {
  const version = header(headers, 'x-vault-extension', EXTENSION_VERSION_RE)
  const reloadedFor = header(headers, 'x-vault-extension-reloaded', EXTENSION_VERSION_RE)
  const counted = prev && !prev.version && prev.target === target ? prev.legacyPings : 0
  const legacyPings = version ? 0 : Math.min(99, counted + (ping ? 1 : 0))
  return { version, reloadedFor, target, legacyPings, at: now }
}

/** The reports kept apart, this one in; the oldest go past EXTENSION_INSTANCES_MAX. */
function withInstance(
  instances: ExtensionSeen['instances'],
  id: string,
  next: ExtensionReport
): Record<string, ExtensionReport> {
  const all = Object.entries({ ...instances, [id]: next }).sort(([, a], [, b]) => b.at - a.at)
  return Object.fromEntries(all.slice(0, EXTENSION_INSTANCES_MAX))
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
  const instance = header(headers, 'x-vault-extension-instance', EXTENSION_INSTANCE_RE)
  const before = instance ? prev?.instances?.[instance] : prev
  const next = report(before, headers, target, ping, now)
  if (sameReport(before, next) && before && now - before.at < REWRITE_MS) return null
  const instances = instance ? withInstance(prev?.instances, instance, next) : prev?.instances
  return { ...next, ...(instances ? { instances } : {}) }
}

/** The copies to judge by, by id: each that names itself, or the one record of popups that don't (''). */
function byCopy(seen: ExtensionSeen | null): Record<string, ExtensionReport> {
  if (!seen) return {}
  return seen.instances && Object.keys(seen.instances).length ? seen.instances : { '': seen }
}

/** The copies to judge by: each that names itself, or the one record of popups that don't. */
export const extensionReports = (seen: ExtensionSeen | null): ExtensionReport[] =>
  Object.values(byCopy(seen))

/** Did the step «Завершіть оновлення» shows change (not only the time)? */
export function seenChanged(prev: ExtensionSeen | null, next: ExtensionSeen): boolean {
  const a = byCopy(prev)
  const b = byCopy(next)
  const ids = new Set([...Object.keys(a), ...Object.keys(b)])
  return [...ids].some((id) => !a[id] || !b[id] || !sameReport(a[id], b[id]))
}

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
