import type { Idea } from '@shared/domain/ideas'
import { tagNames } from '@shared/domain/import'

/** An idea in the JSON import's format («Скопіювати як JSON»): import it back and it is the same idea. */
export function ideaJson(i: Idea): {
  title: string
  body: string
  status: Idea['status']
  impact: number
  tags?: string[]
} {
  return { title: i.title, body: i.body, status: i.status, impact: i.impact, ...tagNames(i.tags) }
}
