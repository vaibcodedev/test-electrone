/**
 * Vault's versions (SemVer with pre-releases: «0.1.0-beta.94»). A pre-release sorts before its release, numeric
 * parts compare as numbers («beta.10» after «beta.9»). Something that is not a version sorts before every version.
 */
const VERSION_RE = /^v?(\d+)\.(\d+)\.(\d+)(?:-([0-9A-Za-z.-]+))?(?:\+.*)?$/

interface Parsed {
  core: [number, number, number]
  pre: string[]
}

function parse(v: string): Parsed | null {
  const m = VERSION_RE.exec(v.trim())
  if (!m) return null
  return {
    core: [Number(m[1]), Number(m[2]), Number(m[3])],
    pre: m[4] ? m[4].split('.') : []
  }
}

const NUMERIC = /^\d+$/

function comparePart(a: string, b: string): number {
  const an = NUMERIC.test(a)
  const bn = NUMERIC.test(b)
  if (an && bn) return Math.sign(Number(a) - Number(b))
  // A numeric identifier sorts before an alphanumeric one.
  if (an !== bn) return an ? -1 : 1
  return a < b ? -1 : a > b ? 1 : 0
}

/** < 0 — `a` is older than `b`, 0 — the same, > 0 — newer. */
export function compareVersions(a: string, b: string): number {
  const pa = parse(a)
  const pb = parse(b)
  if (!pa || !pb) return pa ? 1 : pb ? -1 : 0
  for (let i = 0; i < 3; i++) {
    const d = pa.core[i] - pb.core[i]
    if (d) return Math.sign(d)
  }
  // A release is newer than any of its pre-releases.
  if (!pa.pre.length || !pb.pre.length) return pa.pre.length ? -1 : pb.pre.length ? 1 : 0
  for (let i = 0; i < Math.max(pa.pre.length, pb.pre.length); i++) {
    if (pa.pre[i] === undefined) return -1
    if (pb.pre[i] === undefined) return 1
    const d = comparePart(pa.pre[i], pb.pre[i])
    if (d) return d
  }
  return 0
}

export const isNewer = (a: string, b: string): boolean => compareVersions(a, b) > 0
