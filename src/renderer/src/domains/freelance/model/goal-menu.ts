import { Pause, Pencil, Play, Trash2 } from 'lucide-react'
import type { Goal } from '@shared/domain/freelance'
import { useApiMutation } from '@/api/query'
import { defineRecordMenu } from '@/components/common/record-menu'
import { goalTitle } from './goal-format'

/**
 * A goal's right click and «⋯»: Змінити / Призупинити (Продовжити) / Видалити. Not «Відновити»: in the app that
 * word means back from the trash. Not an entity of the registry (no pins, no link); deleted for good, so it asks.
 * The edit dialog is the page's, one for all cards: `onEdit` opens it.
 */
export const goalMenu = defineRecordMenu<Goal, { onEdit: () => void }>({
  title: goalTitle,
  useGroups(goal, { onEdit }) {
    const update = useApiMutation('goals', 'update', {
      successMessage: goal.active ? 'Ціль призупинено' : 'Ціль знову активна'
    })
    const remove = useApiMutation('goals', 'remove', { successMessage: 'Ціль видалено' })
    return {
      open: [{ label: 'Змінити', icon: Pencil, run: onEdit }],
      state: [
        {
          label: goal.active ? 'Призупинити' : 'Продовжити',
          icon: goal.active ? Pause : Play,
          run: () => update.mutate({ id: goal.id, patch: { active: !goal.active } })
        }
      ],
      danger: [
        {
          label: 'Видалити',
          icon: Trash2,
          destructive: true,
          confirm: {
            title: `Видалити ціль «${goalTitle(goal)}»?`,
            description: 'Прогрес за минулі періоди теж зникне. Відновити не можна.',
            confirmLabel: 'Видалити'
          },
          run: () => remove.mutate(goal.id)
        }
      ]
    }
  }
})
