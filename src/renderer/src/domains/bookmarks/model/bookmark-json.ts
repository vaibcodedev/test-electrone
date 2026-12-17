import type { Bookmark } from '@shared/domain/bookmarks'
import { tagNames } from '@shared/domain/import'

/** A bookmark in the JSON import's format («Скопіювати як JSON»): every field the person edits, tags by name. */
export function bookmarkJson(
  b: Bookmark
): Pick<
  Bookmark,
  'title' | 'url' | 'kind' | 'description' | 'reading' | 'status' | 'progress' | 'rating' | 'notes'
> & { tags?: string[] } {
  return {
    title: b.title,
    url: b.url,
    kind: b.kind,
    description: b.description,
    reading: b.reading,
    status: b.status,
    progress: b.progress,
    rating: b.rating,
    notes: b.notes,
    ...tagNames(b.tags)
  }
}
