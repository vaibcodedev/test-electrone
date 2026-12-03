import { type ReactElement } from 'react'
import { type PlanContext } from '@shared/domain/plans'
import type { PlanForecast } from '@shared/domain/plan-engine'
import { Edit } from '../edit'
import { InHandEdit } from '../in-hand-edit'

/** «Гроші на витрати до кінця місяця» edited in place: the pencil of its line, or `trigger` (a link in a sentence). */
export function InHandPopover({
  f,
  ctx,
  trigger
}: {
  f: PlanForecast
  ctx: PlanContext
  trigger?: ReactElement
}): ReactElement {
  return (
    <Edit label="Змінити гроші на витрати до кінця місяця" trigger={trigger}>
      <InHandEdit f={f} ctx={ctx} />
    </Edit>
  )
}
