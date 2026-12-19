import { memo, type ReactElement } from 'react'
import { ArrowDownUp } from 'lucide-react'
import { BOOKMARK_SORTS, type BookmarkSort } from '@shared/domain/bookmarks'
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue
} from '@/components/ui/select'
import { ViewToggle } from '@/components/common/data/view-toggle'
import type { CollectionView } from '@/lib/ui/collection-view'
import { SORT_LABEL } from '../../model/view'

/** The order of the bookmarks and how they are shown («Плитки» / «Список», remembered). */
export const ViewControls = memo(function ViewControls({
  view,
  onView,
  sort,
  onSort
}: {
  view: CollectionView
  onView: (view: CollectionView) => void
  sort: BookmarkSort
  onSort: (sort: BookmarkSort) => void
}): ReactElement {
  return (
    <>
      <Select value={sort} onValueChange={(v) => onSort(v as BookmarkSort)}>
        <SelectTrigger size="sm" className="w-auto gap-2" aria-label="Порядок">
          <ArrowDownUp aria-hidden />
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectGroup>
            {BOOKMARK_SORTS.map((s) => (
              <SelectItem key={s} value={s}>
                {SORT_LABEL[s]}
              </SelectItem>
            ))}
          </SelectGroup>
        </SelectContent>
      </Select>
      <ViewToggle value={view} onChange={onView} />
    </>
  )
})
