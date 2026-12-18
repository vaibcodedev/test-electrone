/**
 * The sections the phone got later (shared/domain/phone/sections-more.ts), field by field — an allowlist, as in
 * sections-records.ts. Text only: no covers, pictures or attachments; a local project is never named.
 */
import type { SectionData } from '@shared/domain/phone/snapshot'
import { pageAll, type Favorites, type PhoneSources, type TagNames } from './sources'

type S = PhoneSources

/** Problems and their solutions; the local project a problem belongs to stays on the computer. */
export async function problemsSection(
  src: S,
  tags: TagNames,
  fav: Favorites
): Promise<SectionData<'problems'>> {
  return (await pageAll((q) => src.problems.list(q))).map((p) => ({
    id: p.id,
    updatedAt: p.updatedAt,
    tags: tags.of(p.tags),
    favorite: fav.has('problem', p.id),
    title: p.title,
    solution: p.solution,
    cause: p.cause,
    errorText: p.errorText,
    context: p.context,
    resolved: p.resolved
  }))
}
