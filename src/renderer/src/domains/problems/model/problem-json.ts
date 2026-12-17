import type { Problem } from '@shared/domain/problems'
import { tagNames } from '@shared/domain/import'

/**
 * A problem in the JSON import's format («Скопіювати як JSON»). The project it belongs to is a link to another record
 * and stays out, as in the import.
 */
export function problemJson(f: Problem): Pick<
  Problem,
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
