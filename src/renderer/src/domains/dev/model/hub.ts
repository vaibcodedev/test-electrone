import { plural } from '@/lib/format/format'
import type { EntityType } from '@shared/entity-types'
import type { RelatedRecord } from '@shared/domain/dev-hub'

/** How the project's page groups what is tied to it: the plan's five first, the rest under «Інше». */
const GROUPS: { label: string; types: EntityType[] }[] = [
  { label: 'Дошки', types: ['board', 'card'] },
  { label: 'Нотатки', types: ['note'] },
  { label: 'Сніпети', types: ['snippet'] },
  { label: 'Проблеми', types: ['problem'] },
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

/** «1 запис згадує «Vault»», «3 записи згадують …», «5 записів згадують …». */
export function mentionsHeadline(count: number, name: string): string {
  return `${count} ${plural(count, ['запис згадує', 'записи згадують', 'записів згадують'])} «${name}»`
}
