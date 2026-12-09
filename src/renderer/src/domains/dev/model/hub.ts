import type { EntityType } from '@shared/entity-types'
import type { RelatedRecord } from '@shared/domain/dev-hub'

/** How the project's page groups what is tied to it: the plan's five first, the rest under «Інше». */
const GROUPS: { label: string; types: EntityType[] }[] = [
  { label: 'Дошки', types: ['board', 'card'] },
  { label: 'Нотатки', types: ['note'] },
  { label: 'Сніпети', types: ['snippet'] },
  { label: 'Помилки', types: ['fix'] },
  { label: 'Закладки', types: ['bookmark'] }
]

export interface RelatedGroup {
  label: string
  items: RelatedRecord[]
}

/** Non-empty groups in a fixed order; inside a group — as main sent them (recently changed first). */
export function groupRelated(items: RelatedRecord[]): RelatedGroup[] {
  const known = new Set(GROUPS.flatMap((g) => g.types))
  const out = GROUPS.map((g) => ({
    label: g.label,
    items: items.filter((i) => g.types.includes(i.type))
  }))
  out.push({ label: 'Інше', items: items.filter((i) => !known.has(i.type)) })
  return out.filter((g) => g.items.length > 0)
}

export const RELATED_HINT =
  'Дошка, нотатки, сніпети, помилки й закладки проєкту — усе на його сторінці. Зв’язок видно з обох записів.'
