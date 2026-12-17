/** Tags in a JSON import and in «Скопіювати як JSON»: by name, not by id (an id means nothing to an AI). */

import { z } from 'zod'
import { MAX_RECORD_TAGS, type Tag } from '../common'
import { tagInputSchema } from '../system'

/**
 * `tags: ["React", "співбесіда"]` — names, the same length limit as a tag typed by hand. Main matches them to
 * existing tags case-insensitively and creates the missing ones (ImportService).
 */
export const importTagsSchema = z.array(tagInputSchema.shape.name).max(MAX_RECORD_TAGS).optional()

/** Spread into an import item schema: `schema.extend(withImportTags)`. */
export const withImportTags = { tags: importTagsSchema }

/** The prompt line about tags (every kind has them). */
export const IMPORT_TAGS_RULE =
  'tags — назви міток запису (необов’язково): наявні мітки підхоплюються без огляду на регістр, відсутні створюються'

/** A record's tags for its JSON: `{ tags: [names] }`, nothing when it has none (no `"tags": []` on every record). */
export function tagNames(tags: readonly Pick<Tag, 'name'>[] | undefined): { tags?: string[] } {
  return tags?.length ? { tags: tags.map((t) => t.name) } : {}
}
