/**
 * Reads what `npm outdated --json` and `npm audit --json` printed. Every output goes through a zod schema; anything
 * else is «незрозуміла відповідь». Error texts are Ukrainian and never carry npm's own words (paths, registry
 * addresses, tokens): only a known error code picks the message.
 */
import { z } from 'zod'
import {
  UPDATE_KINDS,
  type OutdatedPackage,
  type UpdateKind,
  type VulnerabilityCounts
} from '@shared/domain/dev-deps'
import type { NpmRun } from '../../core/npm-probe'

/** More rows would say nothing new and only swell the stored report. */
export const MAX_OUTDATED = 500

const NETWORK = new Set([
  'ENOTFOUND',
  'EAI_AGAIN',
  'ECONNREFUSED',
  'ECONNRESET',
  'ETIMEDOUT',
  'ESOCKETTIMEDOUT',
  'ENETUNREACH',
  'EHOSTUNREACH',
  'ECONNABORTED',
  'ERR_SOCKET_TIMEOUT',
  'UNABLE_TO_GET_ISSUER_CERT_LOCALLY',
  'SELF_SIGNED_CERT_IN_CHAIN'
])
const NETWORK_TEXT = /ENOTFOUND|EAI_AGAIN|ECONNREFUSED|ECONNRESET|ETIMEDOUT|getaddrinfo|network/i

export const DEPS_ERRORS = {
  missing: 'Не знайдено npm: встановіть Node.js (npm іде разом із ним) або додайте npm у PATH.',
  timeout: 'npm не відповів за хвилину — спробуйте ще раз.',
  tooBig: 'Відповідь npm завелика, щоб її показати.',
  network: 'Немає зв’язку з реєстром npm — перевірте інтернет і спробуйте ще раз.',
  noLock:
    'Немає package-lock.json: перевірка йде через npm, а npm audit читає лише його. У проєктах pnpm і yarn його немає — там вразливості покаже pnpm audit / yarn audit.',
  auth: 'Реєстр npm відмовив у доступі: потрібен вхід або токен.',
  notFound: 'Реєстр npm не знайшов частину пакетів (приватні або видалені).',
  noPackage: 'У папці немає package.json — перевіряти нічого.',
  garbled: 'npm повернув незрозумілу відповідь.'
} as const

const npmErrorSchema = z.object({
  error: z.object({
    code: z.string().max(80).nullish(),
    summary: z.string().max(10_000).nullish()
  })
})

const outdatedEntrySchema = z.object({
  current: z.string().max(200).nullish(),
  wanted: z.string().max(200).nullish(),
  latest: z.string().max(200).nullish()
})
const outdatedSchema = z.record(
  z.string().min(1).max(214),
  z.union([outdatedEntrySchema, z.array(outdatedEntrySchema).max(50)])
)

const count = z.number().int().nonnegative().catch(0)
const countsSchema = z.object({
  info: count.default(0),
  low: count.default(0),
  moderate: count.default(0),
  high: count.default(0),
  critical: count.default(0),
  total: z.number().int().nonnegative().optional().catch(undefined)
})
/** npm 7+ (auditReportVersion 2) and npm 6 both put the counts in metadata.vulnerabilities. */
const auditSchema = z.object({ metadata: z.object({ vulnerabilities: countsSchema }) })

const SEMVER = /^v?(\d+)\.(\d+)\.(\d+)(?:[-+].*)?$/

/** major / minor / patch by the first number that differs; anything but plain x.y.z is `other`. */
export function updateKind(current: string | null, latest: string): UpdateKind {
  const a = current ? SEMVER.exec(current) : null
  const b = SEMVER.exec(latest)
  if (!a || !b) return 'other'
  if (a[1] !== b[1]) return 'major'
  if (a[2] !== b[2]) return 'minor'
  return 'patch'
}

/** The JSON object npm printed: a line of warnings before it (old npm) is skipped. */
function jsonOf(stdout: string): unknown {
  const text = stdout.trim()
  if (!text) return undefined
  try {
    return JSON.parse(text)
  } catch {
    const start = text.indexOf('{')
    const end = text.lastIndexOf('}')
    if (start < 0 || end <= start) return undefined
    try {
      return JSON.parse(text.slice(start, end + 1))
    } catch {
      return undefined
    }
  }
}

/** The message for an `{ "error": … }` npm printed instead of a result. */
function npmErrorMessage(
  code: string | null | undefined,
  summary: string | null | undefined
): string {
  const c = (code ?? '').toUpperCase()
  if (NETWORK.has(c) || (!c && NETWORK_TEXT.test(summary ?? ''))) return DEPS_ERRORS.network
  if (c === 'ENOLOCK') return DEPS_ERRORS.noLock
  if (c === 'E401' || c === 'E403' || c === 'ENEEDAUTH') return DEPS_ERRORS.auth
  if (c === 'E404') return DEPS_ERRORS.notFound
  if (c === 'ENOENT' || c === 'EAUDITNOPJSON') return DEPS_ERRORS.noPackage
  if (NETWORK_TEXT.test(summary ?? '')) return DEPS_ERRORS.network
  // Only a plain error code goes into the text, never npm's own words.
  return /^E[A-Z0-9_]{1,40}$/.test(c)
    ? `npm завершився з помилкою (${c}).`
    : 'npm завершився з помилкою.'
}

/** Failure of the run itself, or the error npm printed; null — there is a result to read. */
function runError(run: NpmRun, data: unknown): string | null {
  if (run.failure === 'missing') return DEPS_ERRORS.missing
  if (run.failure === 'timeout') return DEPS_ERRORS.timeout
  if (run.failure === 'too-big') return DEPS_ERRORS.tooBig
  // 9009 — cmd.exe found no such program; nothing printed and a failure code — npm did not really run.
  if (run.code === 9009 || (!run.stdout.trim() && run.code !== 0)) return DEPS_ERRORS.missing
  const err = npmErrorSchema.safeParse(data)
  return err.success ? npmErrorMessage(err.data.error.code, err.data.error.summary) : null
}

const KIND_ORDER = new Map<UpdateKind, number>(UPDATE_KINDS.map((k, i) => [k, i]))

export function parseOutdated(run: NpmRun): {
  outdated: OutdatedPackage[] | null
  error: string | null
} {
  const data = jsonOf(run.stdout)
  const failed = runError(run, data)
  if (failed) return { outdated: null, error: failed }
  // Nothing outdated: npm prints `{}` (or nothing at all, older versions) and exits 0.
  if (data === undefined && run.code === 0 && !run.stdout.trim())
    return { outdated: [], error: null }
  const parsed = outdatedSchema.safeParse(data)
  if (!parsed.success) return { outdated: null, error: DEPS_ERRORS.garbled }
  const seen = new Set<string>()
  const out: OutdatedPackage[] = []
  for (const [name, value] of Object.entries(parsed.data)) {
    // Workspaces list a package once per dependent: one row per installed version.
    for (const e of Array.isArray(value) ? value : [value]) {
      const latest = e.latest ?? e.wanted
      if (!latest) continue
      const current = e.current ?? null
      const key = `${name}@${current ?? ''}`
      if (seen.has(key)) continue
      seen.add(key)
      out.push({
        name,
        current,
        wanted: e.wanted ?? null,
        latest,
        kind: updateKind(current, latest)
      })
    }
  }
  out.sort(
    (a, b) =>
      KIND_ORDER.get(a.kind)! - KIND_ORDER.get(b.kind)! ||
      a.name.localeCompare(b.name, 'en') ||
      (a.current ?? '').localeCompare(b.current ?? '', 'en')
  )
  return { outdated: out.slice(0, MAX_OUTDATED), error: null }
}

export function parseAudit(run: NpmRun): {
  vulnerabilities: VulnerabilityCounts | null
  error: string | null
} {
  const data = jsonOf(run.stdout)
  const failed = runError(run, data)
  if (failed) return { vulnerabilities: null, error: failed }
  const parsed = auditSchema.safeParse(data)
  if (!parsed.success) return { vulnerabilities: null, error: DEPS_ERRORS.garbled }
  const v = parsed.data.metadata.vulnerabilities
  const sum = v.info + v.low + v.moderate + v.high + v.critical
  // npm 6 has no total; npm 7+ counts vulnerable packages there, the same sum.
  return {
    vulnerabilities: {
      critical: v.critical,
      high: v.high,
      moderate: v.moderate,
      low: v.low,
      info: v.info,
      total: v.total ?? sum
    },
    error: null
  }
}
