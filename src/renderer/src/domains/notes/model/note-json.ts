import type { Note } from '@shared/domain/notes'
import { tagNames } from '@shared/domain/import'

/** A note in the JSON import's format («Скопіювати як JSON»): import it back and it is the same note. */
export function noteJson(n: Note): Pick<Note, 'title' | 'body' | 'folder'> & { tags?: string[] } {
  return { title: n.title, body: n.body, folder: n.folder, ...tagNames(n.tags) }
}
