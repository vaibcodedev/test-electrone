/**
 * Sections the phone got later (from beta.112): Проблеми, Календар, Дошки, Вакансії and Фриланс. The same rules as
 * sections.ts — an explicit list of fields per record, text only, enumerations as strings. Every one is optional in a
 * snapshot: an older Vault never sends them, an older phone app drops them unread.
 */
import { z } from 'zod'
import { favorite, record, str } from './fields'

/** «Проблеми»: what went wrong and how it was solved. No local project: it never reaches the phone. */
export const problemSchema = z.object({
  ...record,
  favorite,
  title: str,
  solution: str,
  /** «Чому так». */
  cause: str,
  errorText: str,
  /** «Де»: the stack or area. */
  context: str,
  resolved: z.boolean()
})

export const moreSectionSchemas = {
  problems: z.array(problemSchema)
} as const
