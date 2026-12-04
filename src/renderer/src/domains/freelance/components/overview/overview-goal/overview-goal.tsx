import { useState, type ReactElement } from 'react'
import type { GoalProgress } from '@shared/domain/freelance'
import { useApi } from '@/api/query'
import { bindMenu } from '@/components/common/record-menu'
import { goalMenu } from '../../../model/goal-menu'
import { GoalCard } from '../../goals/goal-card'
import { GoalDialog } from '../../goals/goal-dialog'

/**
 * A goal on the freelance overview: the card of «Цілі» with the same right click and «⋯»; its name leads there.
 */
export function OverviewGoal({
  g,
  platformName
}: {
  g: GoalProgress
  platformName?: string
}): ReactElement {
  const { data: goals = [] } = useApi('goals', 'list')
  const goal = goals.find((x) => x.id === g.id)
  const [editOpen, setEditOpen] = useState(false)
  return (
    <>
      <GoalCard
        g={g}
        platformName={platformName}
        to="/freelance/goals"
        menu={goal && bindMenu(goalMenu, goal, { onEdit: () => setEditOpen(true) })}
      />
      <GoalDialog goal={goal} open={editOpen} onOpenChange={setEditOpen} />
    </>
  )
}
