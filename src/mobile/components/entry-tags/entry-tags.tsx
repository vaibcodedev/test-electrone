import { useMemo, type ReactElement } from 'react'
import type { Tag } from '@shared/domain/common'
import { TagList } from '@/components/common/record/tags/tag-list'
import { useTagColors } from '../../lib/tag-colors'

/** A record's tags as Vault draws them: chips with the tag's colour dot (`max` of them, then «+N»). */
export function EntryTags({
  names,
  max,
  className
}: {
  names: string[]
  max?: number
  className?: string
}): ReactElement | null {
  const colors = useTagColors()
  const tags = useMemo<Tag[]>(
    () => names.map((name) => ({ id: name, name, color: colors.get(name) ?? null, createdAt: 0 })),
    [names, colors]
  )
  return <TagList tags={tags} max={max ?? names.length} className={className} />
}
