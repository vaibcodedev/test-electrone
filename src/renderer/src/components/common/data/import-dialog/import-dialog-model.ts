import { describeZodError } from '@shared/zod-locale'
import { IMPORT_DEFS, type ImportKind } from '@shared/domain/import'

/** The largest file (and pasted text) the import reads. */
export const MAX_FILE_BYTES = 2 * 1024 * 1024

/** Accepts raw JSON or an AI answer with ```json fences / text around the JSON. */
function extractJson(raw: string): string {
  const fenced = raw.match(/```(?:json)?\s*([\s\S]*?)```/i)
  if (fenced) return fenced[1]
  const starts = [raw.indexOf('{'), raw.indexOf('[')].filter((i) => i >= 0)
  if (!starts.length) return raw
  const start = Math.min(...starts)
  const end = Math.max(raw.lastIndexOf('}'), raw.lastIndexOf(']'))
  return end > start ? raw.slice(start, end + 1) : raw
}

export type Parsed =
  { ok: true; data: unknown; count: number; titles: string[] } | { ok: false; error: string } | null

/** The pasted text read as records of `kind`: null while empty, else the preview or a clear error. */
export function parseImport(kind: ImportKind, raw: string): Parsed {
  if (!raw.trim()) return null
  let json: unknown
  try {
    json = JSON.parse(extractJson(raw))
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
