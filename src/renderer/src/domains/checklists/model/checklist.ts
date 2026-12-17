import {
  checklistItemInputSchema,
  type Checklist,
  type ChecklistItem
} from '@shared/domain/checklists'
import { tagNames } from '@shared/domain/import'
import { limitsOf } from '@/lib/form/limits'

export const ITEM_LIMITS = limitsOf(checklistItemInputSchema)

export const NO_SECTION = 'Без розділу'

/**
 * A checklist in the import's JSON format («Скопіювати як JSON» on its page and in its menu), tags by name;
 * `items` in their order. One object: the import takes it as is, or several of them in an array.
 */
export function checklistJson(
  c: Pick<Checklist, 'title' | 'description' | 'tags'>,
  items: ChecklistItem[]
): {
  title: string
  description: string
  tags?: string[]
  sections: { title: string; items: unknown[] }[]
} {
  return {
    title: c.title,
    description: c.description,
    ...tagNames(c.tags),
    sections: groupBySection(items).map(([section, list]) => ({
      title: section,
      items: list.map((i) => (i.hint ? { text: i.text, hint: i.hint } : i.text))
    }))
  }
}

/** Groups items by section, keeping the order in which sections first appear. */
export function groupBySection(items: ChecklistItem[]): [string, ChecklistItem[]][] {
  const map = new Map<string, ChecklistItem[]>()
  for (const item of items) map.set(item.section, [...(map.get(item.section) ?? []), item])
  return [...map.entries()]
}
