import type { Snippet } from '@shared/domain/snippets'
import { tagNames } from '@shared/domain/import'

/** A snippet in the JSON import's format («Скопіювати як JSON»): import it back and it is the same snippet. */
export function snippetJson(
  s: Snippet
): Pick<Snippet, 'title' | 'language' | 'description' | 'code'> & { tags?: string[] } {
  return {
    title: s.title,
    language: s.language,
    description: s.description,
    code: s.code,
    ...tagNames(s.tags)
  }
}
