import type { MessageTemplate } from '@shared/domain/freelance'
import { tagNames } from '@shared/domain/import'

/** A message template in the JSON import's format («Скопіювати як JSON»): every version, tags by name. */
export function templateJson(
  t: MessageTemplate
): Pick<
  MessageTemplate,
  'situation' | 'purpose' | 'title' | 'trigger' | 'body' | 'bodyName' | 'versions' | 'note'
> & { tags?: string[] } {
  return {
    situation: t.situation,
    purpose: t.purpose,
    title: t.title,
    trigger: t.trigger,
    body: t.body,
    bodyName: t.bodyName,
    versions: t.versions.map((v) => ({ name: v.name, body: v.body })),
    note: t.note,
    ...tagNames(t.tags)
  }
}
