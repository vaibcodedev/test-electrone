import type { RedFlag } from '@shared/domain/freelance'
import { tagNames } from '@shared/domain/import'

/** A red flag in the JSON import's format («Скопіювати як JSON»): import it back and it is the same flag. */
export function redFlagJson(
  f: RedFlag
): Pick<RedFlag, 'title' | 'signs' | 'action' | 'severity'> & { tags?: string[] } {
  return {
    title: f.title,
    signs: f.signs,
    action: f.action,
    severity: f.severity,
    ...tagNames(f.tags)
  }
}
