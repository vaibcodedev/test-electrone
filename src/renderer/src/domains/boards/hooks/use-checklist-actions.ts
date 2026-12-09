import { useApiMutation } from '@/api/query'
import type { ChecklistActions } from '../model/actions'

/** A card's checklist items: add, tick, rename, remove. */
export function useChecklistActions(cardId: string): ChecklistActions {
  const add = useApiMutation('cards', 'addCheck')
  const update = useApiMutation('cards', 'updateCheck')
  const remove = useApiMutation('cards', 'removeCheck')
  return {
    add: (text, onAdded) => add.mutate({ cardId, text }, { onSuccess: onAdded }),
    adding: add.isPending,
    setDone: (id, done) => update.mutate({ id, done }),
    rename: (id, text) => update.mutate({ id, text }),
    remove: (id) => remove.mutate(id)
  }
}
