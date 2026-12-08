import { log } from './logger'
import type { Outside } from './outside'
import { UserError } from './util'

/**
 * Opens a file or folder in its default app. shell.openPath reports failure as a returned English string,
 * not an exception: without this a missing folder made the button silently do nothing.
 */
export async function openPathOrThrow(
  outside: Pick<Outside, 'openPath'>,
  abs: string,
  message: string
): Promise<void> {
  const err = await outside.openPath(abs)
  if (err) {
    log.warn('[open]', abs, err)
    throw new UserError(message)
  }
}
