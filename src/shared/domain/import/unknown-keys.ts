/**
 * Keys of a JSON import that the kind's schema doesn't know. Zod drops them silently, so a typo (`tag` instead of
 * `tags`) lost data without a word: the dialog now names them before the import. Read from the schema itself
 * (`shape` of every object, through wrappers, pipes, arrays and unions) — no list per kind.
 */

import type { z } from 'zod'

/** zod 4 `schema.def`: only what the walk reads. */
type Node = {
  def?: {
    type?: string
    innerType?: Node
    in?: Node
    out?: Node
    element?: Node
    options?: Node[]
    shape?: Record<string, Node>
  }
}

/**
 * Service fields of Vault's own records (a row of «Експорт → JSON»): known to be left out, nothing to warn about.
 * «Скопіювати як JSON» gives none of them.
 */
const SERVICE_KEYS = new Set(['id', 'createdAt', 'updatedAt', 'deletedAt'])

export interface UnknownImportKey {
  /** Path without indices: `tag`, `sections.items.hnit`. */
  path: string
  /** Records (from 1) that have it, ascending. */
  records: number[]
  /** A known key at the same place it is likely a typo of (`tag` → `tags`). */
  suggestion?: string
}

const isObject = (v: unknown): v is Record<string, unknown> =>
  !!v && typeof v === 'object' && !Array.isArray(v)

/**
 * Through default / optional / nullable / catch / readonly and pipes to the schema that checks the shape. A pipe
 * checks its input with `in` unless `in` is a function (`z.preprocess`); `.transform()` keeps the object in `in`.
 */
function unwrap(node: Node): Node {
  let t = node
  for (let guard = 0; guard < 50; guard++) {
    const d = t.def
    if (d?.innerType) t = d.innerType
    else if (d?.type === 'pipe' && d.in && d.out) t = d.in.def?.type === 'transform' ? d.out : d.in
    else break
  }
  return t
}

const norm = (key: string): string => key.toLowerCase().replace(/[_\-\s]/g, '')

/** Edit distance of two short keys; two swapped letters («titel», «hnit») count as one edit. */
function distance(a: string, b: string): number {
  const d = Array.from({ length: a.length + 1 }, (_, i) =>
    Array.from({ length: b.length + 1 }, (_, j) => (i === 0 ? j : j === 0 ? i : 0))
  )
  for (let i = 1; i <= a.length; i++)
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + cost)
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1])
        d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1)
    }
  return d[a.length][b.length]
}

/**
 * The known key `key` is most likely a misspelling of: another case or `_`, one edit (a letter added, lost,
 * changed or two swapped), two for keys longer than four letters.
 */
function closest(key: string, known: string[]): string | undefined {
  const k = norm(key)
  let best: string | undefined
  let bestDistance = k.length <= 4 ? 1 : 2
  for (const candidate of known) {
    const d = distance(k, norm(candidate))
    if (d === 0) return candidate
    if (d < bestDistance || (d === bestDistance && !best)) {
      best = candidate
      bestDistance = d
    }
  }
  return best
}

type Found = (path: string, record: number, suggestion: string | undefined) => void

function walk(node: Node, value: unknown, path: string[], record: number, found: Found): void {
  const d = unwrap(node).def
  if (!d) return
  if (d.type === 'array' && d.element) {
    if (Array.isArray(value)) for (const v of value) walk(d.element, v, path, record, found)
    return
  }
  if (d.type === 'union' && d.options) {
    // `"text"` or `{ "text", "hint" }`: the option of the value's own shape; none or several — nothing to say.
    const shapeOf = (v: unknown): string =>
      Array.isArray(v) ? 'array' : isObject(v) ? 'object' : 'other'
    const fits = d.options.filter((o) => unwrap(o).def?.type === shapeOf(value))
    if (fits.length === 1) walk(fits[0], value, path, record, found)
    return
  }
  if (d.type !== 'object' || !d.shape || !isObject(value)) return
  const shape = d.shape
  const known = Object.keys(shape)
  for (const [key, v] of Object.entries(value)) {
    if (Object.hasOwn(shape, key)) walk(shape[key], v, [...path, key], record, found)
    else if (!SERVICE_KEYS.has(key)) found([...path, key].join('.'), record, closest(key, known))
  }
}

/**
 * Keys of `json` the import schema of a kind doesn't take, one entry per path in the order met. `json` is the
 * parsed text as the person gave it: `[…]`, `{ "items": […] }` or one object (a checklist template).
 */
export function unknownImportKeys(schema: z.ZodType, json: unknown): UnknownImportKey[] {
  const root = unwrap(schema as unknown as Node).def
  const list = root?.type === 'array' && root.element ? root.element : (schema as unknown as Node)
  const records =
    root?.type !== 'array'
      ? [json]
      : Array.isArray(json)
        ? json
        : isObject(json) && Array.isArray(json.items)
          ? json.items
          : [json]
  const byPath = new Map<string, UnknownImportKey>()
  records.forEach((item, i) =>
    walk(list, item, [], i + 1, (path, record, suggestion) => {
      const entry = byPath.get(path)
      if (!entry) byPath.set(path, { path, records: [record], ...(suggestion && { suggestion }) })
      else if (entry.records.at(-1) !== record) entry.records.push(record)
    })
  )
  return [...byPath.values()]
}
