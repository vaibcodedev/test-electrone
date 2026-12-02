import { toast } from 'sonner'
import { reportError } from '@/lib/error-reporting'
import { fmtNumber } from '@/lib/format'
import { copyText } from './copy-text'

/**
 * Copies data in the same JSON format the import accepts (to hand it to an AI for improvement). Never throws:
 * a failure is a toast plus the error log.
 */
export function copyAsJson(data: unknown, what: string): Promise<void> {
  return copyLoadedJson(() => data, what)
}

/** Loading the data (a full list from the server) and copying it are told apart: each failure says what to do. */
export async function copyLoadedJson(
  load: () => unknown | Promise<unknown>,
  what: string
): Promise<void> {
  let data: unknown
  try {
    data = await load()
  } catch (e) {
    toast.error('Не вдалося завантажити записи. Спробуйте ще раз.')
    reportError(e, 'import:copyJson')
    return
  }
  await copyText(
    JSON.stringify(data, null, 2),
    Array.isArray(data)
      ? `${what} (${fmtNumber(data.length)}) скопійовано як JSON`
      : `${what} скопійовано як JSON`
  )
}
