/** The filter row of Шаблони, as templates-page has it: «Для чого», then the situation, then the search. */
import { directionOptions } from '@/domains/freelance/model/direction-options'
import { PURPOSE_COLOR } from '@/domains/freelance/model/purpose-colors'
import {
  isBuiltinSituation,
  PURPOSE_LABEL,
  purposeFits,
  situationLabel,
  TEMPLATE_DIRECTIONS,
  TEMPLATE_SITUATIONS,
  type TemplatePurpose
} from '@shared/domain/freelance'
import type { SectionData } from '@shared/domain/phone'
import { naturalCompare } from '@shared/natural-sort'
import { contains, countBy, valueOf } from './helpers'
import type { Choice, FilterState, SectionFilter } from './types'

type Template = SectionData<'templates'>[number]
const PURPOSE = 'purpose'
const SITUATION = 'situation'
const ALL_DIRECTIONS = 'all'
const templateText = (t: Template): string[] => [
  t.title,
  t.trigger,
  ...t.versions.map((v) => v.body)
]

const directionOf = (state: FilterState): (typeof TEMPLATE_DIRECTIONS)[number] | undefined =>
  TEMPLATE_DIRECTIONS.find((d) => d === valueOf(state, PURPOSE))

/** Templates per situation under a direction («Будь-де» ones count in both). */
function situationCounts(data: readonly Template[], dir: string | undefined): Map<string, number> {
  const fits = (t: Template): boolean =>
    !dir || purposeFits(t.purpose as TemplatePurpose, dir as (typeof TEMPLATE_DIRECTIONS)[number])
  return countBy(data.filter(fits), (t) => t.situation)
}

export const templatesFilter: SectionFilter<'templates'> = {
  search: () => 'Шукати в шаблонах',
  controls: (data, state) => {
    const dir = directionOf(state)
    const situation = valueOf(state, SITUATION)
    const purposes = data.map((t) => ({ purpose: t.purpose as TemplatePurpose }))
    const directions = data.some((t) => t.purpose) || dir ? directionOptions(purposes, dir) : []
    const counts = situationCounts(data, dir)
    const own = [...new Set(data.map((t) => t.situation).filter((s) => !isBuiltinSituation(s)))]
    const all = [
      ...new Set([
        ...TEMPLATE_SITUATIONS,
        ...own.sort(naturalCompare),
        ...(situation ? [situation] : [])
      ])
    ]
    const option = (s: string): Choice => ({
      value: s,
      label: situationLabel(s),
      count: counts.get(s) ?? 0
    })
    return [
      ...(directions.length
        ? [
            {
              kind: 'segment' as const,
              id: PURPOSE,
              label: 'Для чого',
              value: dir ?? ALL_DIRECTIONS,
              options: [
                { value: ALL_DIRECTIONS, label: 'Усі', count: data.length },
                ...directions.map(({ value, count }) => ({
                  value,
                  label: PURPOSE_LABEL[value],
                  count,
                  dot: PURPOSE_COLOR[value]
                }))
              ]
            }
          ]
        : []),
      {
        kind: 'pick',
        id: SITUATION,
        allLabel: 'Усі ситуації',
        resetLabel: 'Скинути ситуацію',
        find: 'Знайти ситуацію…',
        value: situation,
        groups: [
          { heading: 'Стандартні', options: all.filter(isBuiltinSituation).map(option) },
          { heading: 'Мої', options: all.filter((s) => !isBuiltinSituation(s)).map(option) }
        ]
      }
    ]
  },
  apply: (data, state) => {
    const dir = directionOf(state)
    const situation = valueOf(state, SITUATION)
    return data.filter(
      (t) =>
        (!dir || purposeFits(t.purpose as TemplatePurpose, dir)) &&
        (!situation || t.situation === situation) &&
        contains(state, templateText(t))
    )
  },
  // A situation with no templates in the new direction goes with it: the filter would not offer it there.
  set: (data, state, id, value) => {
    if (id !== PURPOSE) return { ...state, values: { ...state.values, [id]: value } }
    const dir = value === ALL_DIRECTIONS ? undefined : value
    const situation = valueOf(state, SITUATION)
    const keep = situation !== undefined && !!situationCounts(data, dir).get(situation)
    return {
      ...state,
      values: { ...state.values, [PURPOSE]: dir, [SITUATION]: keep ? situation : undefined }
    }
  }
}
