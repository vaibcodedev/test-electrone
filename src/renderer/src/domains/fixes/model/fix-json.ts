import type { Fix } from '@shared/domain/fixes'
import { tagNames } from '@shared/domain/import'

/**
 * A fix in the JSON import's format («Скопіювати як JSON»). The project it belongs to is a link to another record
 * and stays out, as in the import.
 */
export function fixJson(f: Fix): Pick<
  Fix,
  'title' | 'errorText' | 'cause' | 'solution' | 'context' | 'resolved'
> & {
  tags?: string[]
} {
  return {
    title: f.title,
    errorText: f.errorText,
    cause: f.cause,
    solution: f.solution,
    context: f.context,
    resolved: f.resolved,
    ...tagNames(f.tags)
  }
}
