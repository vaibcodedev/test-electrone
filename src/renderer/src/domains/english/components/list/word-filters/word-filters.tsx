import type { ReactElement } from 'react'
import { WORD_STAGES, type WordStage } from '@shared/domain/english'
import { FilterBar } from '@/components/common/data/filter-bar'
import { FilterChips } from '@/components/common/data/filter-chips'
import { SearchInput } from '@/components/common/data/search-input'
import { TagFilter } from '@/components/common/record/tags'
import { FavoriteFilter } from '@/components/common/data/favorite-filter'
import { presentChips } from '@/components/common/data/filter-helpers'
import { STAGE_COLOR, STAGE_LABEL } from '../../../model/labels'
import type { WordFilters as Filters } from '../../../hooks/use-word-filters'
import { KindSelect } from '../kind-select'

/** The dictionary's filter row: stage chips (only the stages present), then kind, «Обране», tag and search. */
export function WordFilters({
  filters: f,
  byStage
}: {
  filters: Filters
  byStage: Partial<Record<WordStage, number>>
}): ReactElement {
  return (
    <FilterBar
      chips={
        <FilterChips
          label="Стадія"
          allLabel="Усі стадії"
          // The dots are the legend of the same dots in the rows.
          options={presentChips(WORD_STAGES, byStage, (s) => STAGE_LABEL[s], f.stage).map((o) => ({
            ...o,
            dot: STAGE_COLOR[o.value]
          }))}
          value={f.stage}
          onChange={f.setStage}
        />
      }
      trailing={
        <>
          <KindSelect value={f.kind} onChange={f.setKind} />
          <FavoriteFilter type="word" value={f.favorite} onChange={f.setFavorite} />
          <TagFilter value={f.tagId} onChange={f.setTagId} />
          <SearchInput
            value={f.search}
            onChange={f.setSearch}
            placeholder="Слово, переклад, приклад"
          />
        </>
      }
    />
  )
}
