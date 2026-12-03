import { useState, type ReactElement } from 'react'
import { Check, Image } from 'lucide-react'
import { useInfiniteApi } from '@/api/query'
import { useDebounced } from '@/hooks/ui/use-debounced'
import { EmptyState } from '@/components/common/feedback/empty-state'
import { SearchInput } from '@/components/common/data/search-input'
import { VirtualGrid } from '@/components/common/data/virtual-list'
import { Badge } from '@/components/ui/badge'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { DesignMedia } from '../../design-media'
import { designTitle } from '../../../model/labels'

/** Paged, virtualized gallery inside the picker; mounted only while the dialog is open. */
export function DesignPicker({
  inBoard,
  selected,
  onSelectedChange
}: {
  inBoard: Set<string>
  selected: Set<string>
  onSelectedChange: (selected: Set<string>) => void
}): ReactElement {
  const [search, setSearch] = useState('')
  const q = useDebounced(search.trim())
  const list = useInfiniteApi('designs', 'list', { search: q || undefined }, 60)
  const candidates = list.items.filter((d) => !inBoard.has(d.id))
  return (
    <>
      {/* Full width: the default w-72 sat alone in an 880 px dialog. */}
      <SearchInput value={search} onChange={setSearch} className="w-full" autoFocus />
      <ToggleGroup
        type="multiple"
        spacing={2}
        value={[...selected]}
        onValueChange={(v) => onSelectedChange(new Set(v))}
        // Grows with the designs up to the cap: six of them no longer leave half the dialog blank.
        className="max-h-[min(60vh,520px)] min-h-44 w-full flex-col flex-nowrap items-stretch"
        aria-label="Дизайни з галереї"
      >
        <VirtualGrid
          className="p-1"
          items={candidates}
          loading={list.isLoading}
          getKey={(d) => d.id}
          minColumnWidth={180}
          rowHeight={170}
          gap={8}
          hasMore={list.hasMore}
          loadingMore={list.loadingMore}
          onLoadMore={list.loadMore}
          empty={
            <EmptyState
              icon={Image}
              title="Нічого додати"
              hint="Усі дизайни вже в добірці або нічого не знайдено."
            />
          }
          renderItem={(d) => {
            const title = designTitle(d)
            return (
              // The title under the thumbnail: similar screenshots are told apart by it.
              <ToggleGroupItem
                value={d.id}
                aria-label={title}
                // The gallery's tile (surface frame, title inside, inset outline when picked): the same card in both places.
                className="tile h-auto w-full flex-col items-stretch gap-1.5 rounded-2xl bg-surface p-1.5 pb-2 text-caption font-normal on:bg-accent on:outline-2 on:-outline-offset-2 on:outline-ring"
              >
                <span className="relative block aspect-4/3 overflow-hidden rounded-xl bg-card">
                  <DesignMedia path={d.imagePath} play="none" className="size-full object-cover" />
                  {selected.has(d.id) && (
                    <Badge variant="lime" className="absolute top-2 right-2 size-6 p-0">
                      <Check />
                    </Badge>
                  )}
                </span>
                <span className="truncate px-1.5 text-left text-body font-medium" title={title}>
                  {title}
                </span>
              </ToggleGroupItem>
            )
          }}
        />
      </ToggleGroup>
    </>
  )
}
