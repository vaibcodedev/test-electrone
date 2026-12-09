import type { ReactElement } from 'react'
import { DESIGN_KINDS } from '@shared/domain/designs'
import { FilterBar } from '@/components/common/data/filter-bar'
import { FilterChips } from '@/components/common/data/filter-chips'
import { SearchInput } from '@/components/common/data/search-input'
import { TagFilter } from '@/components/common/record/tags'
import { FavoriteFilter } from '@/components/common/data/favorite-filter'
import { KIND_LABEL } from '../../../model/labels'
import type { DesignFilters } from '../../../hooks/use-design-filters'
import { ColorFilter } from '../color-filter'

/** The gallery's filter row: kind chips, then «Обране», tag, colour and the search. */
export function GalleryFilters({
  filters: f,
  palette
}: {
  filters: DesignFilters
  palette: string[]
}): ReactElement {
  return (
    <FilterBar
      chips={
        <FilterChips
          label="Тип"
          allLabel="Усі"
          options={DESIGN_KINDS.map((k) => ({ value: k, label: KIND_LABEL[k] }))}
          value={f.kind}
          onChange={f.setKind}
        />
      }
      trailing={
        <>
          <FavoriteFilter type="design" value={f.favorite} onChange={f.setFavorite} />
          <TagFilter entityType="design" value={f.tagId} onChange={f.setTagId} />
          <ColorFilter palette={palette} value={f.color} onChange={f.setColor} />
          <SearchInput value={f.search} onChange={f.setSearch} />
        </>
      }
    />
  )
}
