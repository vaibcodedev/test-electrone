import type { ReactElement } from 'react'
import { isBuiltinSituation, situationLabel } from '@shared/domain/freelance'
import { ValueFilter } from '@/components/common/data/value-filter'

export interface SituationCount {
  value: string
  count: number
}

/**
 * The situation filter of «Шаблони» (`ValueFilter`): built-in situations, then the person's own ones. Not chips:
 * the person types their own situations, so their number has no limit, and chips took over the page.
 */
export function SituationFilter({
  value,
  options,
  onChange
}: {
  value: string | undefined
  /** In menu order: built-in ones first, then the person's own. */
  options: SituationCount[]
  onChange: (situation: string | undefined) => void
}): ReactElement | null {
  const toOption = (o: SituationCount): { value: string; label: string; count: number } => ({
    value: o.value,
    label: situationLabel(o.value),
    count: o.count
  })
  return (
    <ValueFilter
      value={value}
      onChange={onChange}
      groups={[
        {
          heading: 'Стандартні',
          options: options.filter((o) => isBuiltinSituation(o.value)).map(toOption)
        },
        {
          heading: 'Мої',
          options: options.filter((o) => !isBuiltinSituation(o.value)).map(toOption)
        }
      ]}
      allLabel="Усі ситуації"
      searchPlaceholder="Знайти ситуацію…"
      resetLabel="Скинути ситуацію"
    />
  )
}
