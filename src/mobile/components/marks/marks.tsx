import type { ReactElement } from 'react'
import { Badge } from '@/components/ui/badge'
import { TagDot } from '@/components/common/record/tags/tag-dot'
import type { Mark } from '../../model/types'

/** Type and status badges of a record, the colours Vault gives them (docs/design-system.md §6). */
export function Marks({ marks }: { marks: Mark[] }): ReactElement | null {
  if (!marks.length) return null
  return (
    <>
      {marks.map((m) => (
        <Badge key={m.text} variant={m.tone} className="max-w-full">
          {m.dot && <TagDot color={m.dot} />}
          <span className="min-w-0 truncate">{m.text}</span>
        </Badge>
      ))}
    </>
  )
}
