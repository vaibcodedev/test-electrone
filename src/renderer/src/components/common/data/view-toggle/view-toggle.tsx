import { memo, type ReactElement } from 'react'
import { LayoutGrid, List } from 'lucide-react'
import { Segmented } from '@/components/common/form/segmented'
import { COLLECTION_VIEW_LABEL, type CollectionView } from '@/lib/ui/collection-view'

const OPTIONS = [
  {
    value: 'tiles' as const,
    label: <LayoutGrid aria-hidden />,
    title: COLLECTION_VIEW_LABEL.tiles
  },
  { value: 'list' as const, label: <List aria-hidden />, title: COLLECTION_VIEW_LABEL.list }
]

/**
 * «Плитки / Список» in the page header (shadcn ToggleGroup through `Segmented`): two icons, each named for screen
 * readers and in a Tooltip. The value comes from `useCollectionView(pageKey)`.
 */
export const ViewToggle = memo(function ViewToggle({
  value,
  onChange
}: {
  value: CollectionView
  onChange: (view: CollectionView) => void
}): ReactElement {
  return (
    <Segmented<CollectionView> label="Вигляд" value={value} onChange={onChange} options={OPTIONS} />
  )
})
