import type { ClaudeItem } from '@shared/domain/claude'
import { tagNames } from '@shared/domain/import'

/**
 * An AI-base record in the JSON import's format («Скопіювати як JSON»): every field the person edits, tags by name.
 * The copy counter is Vault's own statistics, not part of the record.
 */
export function claudeJson(c: ClaudeItem): Pick<
  ClaudeItem,
  'kind' | 'title' | 'summary' | 'content' | 'url' | 'works'
> & {
  tags?: string[]
} {
  return {
    kind: c.kind,
    title: c.title,
    summary: c.summary,
    content: c.content,
    url: c.url,
    works: c.works,
    ...tagNames(c.tags)
  }
}
