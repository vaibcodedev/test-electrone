import { useState, type ReactElement } from 'react'
import { MoreHorizontal, Pause, Pencil, Play, Trash2 } from 'lucide-react'
import { type Goal } from '@shared/domain/freelance'
import { useApiMutation } from '@/api/query'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger
} from '@/components/ui/dropdown-menu'
import { Confirm } from '@/components/common/feedback/confirm'
import { IconAction } from '@/components/common/actions/icon-action'
import { goalTitle } from '../../model/goal-format'
import { GoalDialog } from './goal-dialog'

/**
 * ⋯ menu instead of bare icons + an unlabeled switch: Змінити / Призупинити (Продовжити) / Видалити.
 * Not «Відновити»: in the app that word means back from the trash.
 */
export function GoalMenu({ goal }: { goal: Goal }): ReactElement {
  const [editing, setEditing] = useState(false)
  const [confirming, setConfirming] = useState(false)
  const update = useApiMutation('goals', 'update', {
    successMessage: goal.active ? 'Ціль призупинено' : 'Ціль знову активна'
  })
  const remove = useApiMutation('goals', 'remove', { successMessage: 'Ціль видалено' })
  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <IconAction label="Дії з ціллю">
            <MoreHorizontal />
          </IconAction>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuItem onSelect={() => setEditing(true)}>
            <Pencil /> Змінити
          </DropdownMenuItem>
          <DropdownMenuItem
            onSelect={() => update.mutate({ id: goal.id, patch: { active: !goal.active } })}
          >
            {goal.active ? <Pause /> : <Play />} {goal.active ? 'Призупинити' : 'Продовжити'}
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem variant="destructive" onSelect={() => setConfirming(true)}>
            <Trash2 /> Видалити
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      <GoalDialog goal={goal} open={editing} onOpenChange={setEditing} />
      <Confirm
        open={confirming}
        onOpenChange={setConfirming}
        title={`Видалити ціль «${goalTitle(goal)}»?`}
        description="Прогрес за минулі періоди теж зникне. Відновити не можна."
        onConfirm={() => remove.mutate(goal.id)}
      />
    </>
  )
}
