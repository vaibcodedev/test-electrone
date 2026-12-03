import type { ReactElement } from 'react'
import { ArrowDownUp, LayoutGrid, List } from 'lucide-react'
import { BOOKMARK_SORTS, type BookmarkSort } from '@shared/domain/bookmarks'
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue
} from '@/components/ui/select'
import { Segmented } from '@/components/common/form/segmented'
import { SORT_LABEL, type BookmarkView } from '../model/view'

/** The order of the bookmarks and how they are shown («Плитки» / «Список», remembered). */
export function ViewControls({
  view,
  onView,
  sort,
  onSort
}: {
  view: BookmarkView
  onView: (view: BookmarkView) => void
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
      <Segmented<BookmarkView>
        label="Вигляд"
        value={view}
        onChange={onView}
        options={[
          { value: 'tiles', label: <LayoutGrid aria-hidden />, title: 'Плитки' },
          { value: 'list', label: <List aria-hidden />, title: 'Список' }
        ]}
      />
    </>
  )
}
