/**
 * A local project as the centre of its work: the records tied to it through ordinary «Зв’язки» and the project's tag
 * (a tag named like the project), and records that only mention its name — offered for linking, never linked alone.
 */
import { z } from 'zod'
import { entityRefSchema, idSchema, type EntitySummary } from './common'

/** A record of the project: linked (`linkId`), carrying the project's tag (`viaTag`), or both. */
export interface RelatedRecord extends EntitySummary {
  linkId: string | null
  viaTag: boolean
}

export interface ProjectRelated {
  /** The tag named like the project (any case), if there is one. */
  tag: { id: string; name: string } | null
  items: RelatedRecord[]
}

/** A record whose title or text mentions the project's name and is not tied to it yet. */
export type LinkSuggestion = EntitySummary

/** «Зв’язати всі»: bounded, it arrives over IPC. */
export const linkManySchema = z.object({
  projectId: idSchema,
  refs: z.array(entityRefSchema).min(1).max(100)
})
export type LinkManyInput = z.input<typeof linkManySchema>
