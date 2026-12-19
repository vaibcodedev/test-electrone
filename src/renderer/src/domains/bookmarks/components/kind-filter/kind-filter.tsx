import { memo, type ReactElement } from 'react'
import { BOOKMARK_KINDS, type BookmarkKind } from '@shared/domain/bookmarks'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue
} from '@/components/ui/select'
import { KIND_LABEL } from '../../model/labels'
import { ALL_KINDS } from '../../model/constants'

/** «Усі типи» or one kind, with counts: only kinds that have bookmarks, plus the chosen one. */
export const KindFilter = memo(function KindFilter({
  value,
  counts,
  onChange
}: {
  value: BookmarkKind | undefined
  counts: Partial<Record<BookmarkKind, number>>
  onChange: (kind: BookmarkKind | undefined) => void
}): ReactElement {
  return (
    <Select
      value={value ?? ALL_KINDS}
      onValueChange={(v) => onChange(v === ALL_KINDS ? undefined : (v as BookmarkKind))}
    >
      <SelectTrigger size="sm" className="w-44" aria-label="Тип">
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        <SelectItem value={ALL_KINDS}>Усі типи</SelectItem>
        {BOOKMARK_KINDS.filter((k) => counts[k] || k === value).map((k) => (
          <SelectItem key={k} value={k}>
            {KIND_LABEL[k]} · {counts[k] ?? 0}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  )
})
