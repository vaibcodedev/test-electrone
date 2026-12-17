import { describeZodError } from '@shared/zod-locale'
import {
  IMPORT_DEFS,
  unknownImportKeys,
  type ImportKind,
  type UnknownImportKey
} from '@shared/domain/import'
import { fmtNumber, plural } from '@/lib/format/format'

/** The largest file (and pasted text) the import reads. */
export const MAX_FILE_BYTES = 2 * 1024 * 1024

/**
 * Raw JSON or an AI answer with ```json fences / text around the JSON. The text as it is goes first: a note, a
 * prompt or a problem often holds a ``` code block inside its Markdown, and cutting at that fence broke valid JSON.
 */
function parseJson(raw: string): unknown {
  const starts = [raw.indexOf('{'), raw.indexOf('[')].filter((i) => i >= 0)
  const start = starts.length ? Math.min(...starts) : -1
  const end = Math.max(raw.lastIndexOf('}'), raw.lastIndexOf(']'))
  const candidates = [
    raw,
    // Text around the JSON (fences included): from the first bracket to the last one.
    start >= 0 && end > start ? raw.slice(start, end + 1) : null,
    raw.match(/```(?:json)?\s*([\s\S]*?)```/i)?.[1] ?? null
  ]
  for (const text of candidates) {
    if (text === null) continue
    try {
      return JSON.parse(text)
    } catch {
      // The next way of reading it.
    }
  }
  throw new SyntaxError('not JSON')
}

export type Parsed =
  | {
      ok: true
      data: unknown
      count: number
      titles: string[]
      /** Keys the kind doesn't take: left out, named in the preview (a typo like `tag` loses data). */
      unknown: UnknownImportKey[]
    }
  | { ok: false; error: string }
  | null

/** How many fields and record numbers the warning names before «і ще N». */
const SHOWN_KEYS = 5
const SHOWN_RECORDS = 3

/** «запис 2» / «записи 1, 2, 3 і ще 4». */
function recordsText(records: number[]): string {
  if (records.length === 1) return `запис ${records[0]}`
  const more = records.length - SHOWN_RECORDS
  return `записи ${records.slice(0, SHOWN_RECORDS).join(', ')}${more > 0 ? ` і ще ${fmtNumber(more)}` : ''}`
}

/** Lines of the warning: «tag» (записи 1, 2) — можливо, «tags»?; the rest as «і ще N полів». */
export function unknownKeyLines(keys: UnknownImportKey[]): string[] {
  const lines = keys.slice(0, SHOWN_KEYS).map((k) => {
    const hint = k.suggestion ? ` — можливо, «${k.suggestion}»?` : ''
    return `«${k.path}» (${recordsText(k.records)})${hint}`
  })
  const more = keys.length - SHOWN_KEYS
  if (more > 0) lines.push(`і ще ${fmtNumber(more)} ${plural(more, ['поле', 'поля', 'полів'])}`)
  return lines
}

/** The fields alone, for the summary toast: «tag, priority». */
export function unknownKeyNames(keys: UnknownImportKey[]): string {
  const names = keys.slice(0, SHOWN_KEYS).map((k) => k.path)
  const more = keys.length - SHOWN_KEYS
  return names.join(', ') + (more > 0 ? ` і ще ${fmtNumber(more)}` : '')
}

/** The pasted text read as records of `kind`: null while empty, else the preview or a clear error. */
export function parseImport(kind: ImportKind, raw: string): Parsed {
  if (!raw.trim()) return null
  let json: unknown
  try {
    json = parseJson(raw)
  } catch {
    // JSON.parse speaks English («Unexpected token…»): say what usually went wrong instead.
    return {
      ok: false,
      error:
        'Це не схоже на JSON. Перевірте, що скопійовано весь текст від [ або { до кінця, без пояснень навколо.'
    }
  }
  const def = IMPORT_DEFS[kind]
  const res = def.schema.safeParse(json)
  if (!res.success) {
    return { ok: false, error: describeZodError(res.error) }
  }
  const titles = def.preview(res.data)
  const count = Array.isArray(res.data) ? res.data.length : 1
  return { ok: true, data: res.data, count, titles, unknown: unknownImportKeys(def.schema, json) }
}
