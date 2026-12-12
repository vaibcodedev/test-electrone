import type Database from 'better-sqlite3'
import { log } from '../core/logger'

/** How many encrypted values are tried: enough to tell «another computer» without walking the whole base. */
const SAMPLE = 20

/** Opens a stored secret; throws when this computer or Windows user can't (SecretBox.decrypt). */
export interface SecretOpener {
  decrypt(stored: string): string
}

/** The first few `enc:` values of access secrets in a (restored) database; none when the table can't be read. */
export function encryptedSamples(db: Database.Database): string[] {
  try {
    const rows = db
      .prepare(
        `SELECT secret, secrets FROM credentials
         WHERE secret LIKE 'enc:%' OR secrets LIKE 'enc:%' LIMIT ?`
      )
      .all(SAMPLE) as { secret: string; secrets: string }[]
    return rows
      .flatMap((r) => [r.secret, r.secrets])
      .filter((v) => v.startsWith('enc:'))
      .slice(0, SAMPLE)
  } catch (e) {
    log.warn('[backup] could not read secrets to check where the backup came from', e)
    return []
  }
}

/**
 * The backup came from another computer (or Windows user) when at least one of its encrypted values can't be
 * opened here. Nothing encrypted — nothing to warn about. Values are never logged, only the count.
 */
export function hasUnreadableSecrets(samples: string[], box: SecretOpener): boolean {
  let failed = 0
  for (const stored of samples) {
    try {
      box.decrypt(stored)
    } catch {
      failed += 1
    }
  }
  if (failed)
    log.warn(`[backup] ${failed} of ${samples.length} checked secrets can't be opened here`)
  return failed > 0
}
