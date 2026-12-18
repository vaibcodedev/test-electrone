/** Filter rows of the sections the phone got later, as their pages in Vault have them (problems-page…). */
import {
  RESOLVED_FILTER_LABEL,
  RESOLVED_FILTERS,
  type ResolvedFilter
} from '@/domains/problems/model/constants'
import type { SectionData } from '@shared/domain/phone'
import { choices, countBy, markControls, matchesBase, valueOf } from './helpers'
import type { SectionFilter } from './types'

const STATE = 'state'

type Problem = SectionData<'problems'>[number]
const problemText = (p: Problem): string[] => [p.title, p.solution, p.cause, p.errorText, p.context]
const stateOf = (p: Problem): ResolvedFilter => (p.resolved ? 'resolved' : 'open')

/** «Усі · Шукаю рішення · Вирішено», «Обране», «Мітка», the search. */
export const problemsFilter: SectionFilter<'problems'> = {
  search: () => 'Проблема або рішення',
  controls: (data, state) => [
    {
      kind: 'chips',
      id: STATE,
      allLabel: 'Усі',
      value: valueOf(state, STATE),
      options: choices(
        RESOLVED_FILTERS,
        countBy(
          data.filter((p) => matchesBase(p, state, problemText)),
          stateOf
        ),
        (v) => RESOLVED_FILTER_LABEL[v as ResolvedFilter]
      )
    },
    ...markControls(data, state)
  ],
  apply: (data, state) => {
    const want = valueOf(state, STATE)
    return data.filter((p) => (!want || stateOf(p) === want) && matchesBase(p, state, problemText))
  }
}
