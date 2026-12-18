import type { ReactElement, ReactNode } from 'react'
import { WORD_STAGES, type WordStage } from '@shared/domain/english'
import { FilterBar } from '@/components/common/data/filter-bar'
import { SearchInput } from '@/components/common/data/search-input'
import { ValueFilter } from '@/components/common/data/value-filter'
import { TagFilter } from '@/components/common/record/tags'
import { FavoriteFilter } from '@/components/common/data/favorite-filter'
import { STAGE_COLOR, STAGE_LABEL } from '../../../model/labels'
import type { WordFilters as Filters } from '../../../hooks/use-word-filters'
import { KindSelect } from '../kind-select'

/**
 * The dictionary's toolbar: `add` (the add-word field) first, stage and kind as one button each (not a row of chips —
 * the low header of «Клієнти й проєкти»), then «Обране», tag and search. `emptyBase` — an empty dictionary: the
 * field alone.
 */
export function WordFilters({
  add,
  emptyBase,
  filters: f,
  byStage
}: {
  add?: ReactNode
  emptyBase?: boolean
  filters: Filters
  byStage: Partial<Record<WordStage, number>>
}): ReactElement {
  return (
    <FilterBar
      add={add}
      emptyBase={emptyBase}
      chips={
        <>
          {/* Counts hide the stages without words; the dots are the legend of the same dots in the rows. */}
          <ValueFilter
            allLabel="Усі стадії"
            searchPlaceholder="Знайти стадію…"
            resetLabel="Скинути стадію"
            options={WORD_STAGES.map((s) => ({
              value: s,
              label: STAGE_LABEL[s],
              count: byStage[s] ?? 0,
              dot: STAGE_COLOR[s]
            }))}
            value={f.stage}
            onChange={(v) => f.setStage(WORD_STAGES.find((s) => s === v))}
          />
          <KindSelect value={f.kind} onChange={f.setKind} />
        </>
      }
      trailing={
        <>
          <FavoriteFilter type="word" value={f.favorite} onChange={f.setFavorite} />
          <TagFilter entityType="word" value={f.tagId} onChange={f.setTagId} />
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
