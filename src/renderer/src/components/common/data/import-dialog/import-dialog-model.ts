import { describeZodError } from '@shared/zod-locale'
import { IMPORT_DEFS, type ImportKind } from '@shared/domain/import'

/** The largest file (and pasted text) the import reads. */
export const MAX_FILE_BYTES = 2 * 1024 * 1024

/**
 * Raw JSON or an AI answer with ```json fences / text around the JSON. The text as it is goes first: a note, a
 * prompt or a fix often holds a ``` code block inside its Markdown, and cutting at that fence broke valid JSON.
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
  { ok: true; data: unknown; count: number; titles: string[] } | { ok: false; error: string } | null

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
  return { ok: true, data: res.data, count, titles }
}
