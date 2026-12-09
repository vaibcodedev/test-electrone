import { useApiMutation } from '@/api/query'
import type { KanbanActions } from '../model/actions'
import { useRepeatToast } from './use-repeat-toast'

/** Columns and quick cards of a board's kanban: the requests behind its headers and «Додати» forms. */
export function useKanbanActions(boardId: string): KanbanActions {
  const addColumn = useApiMutation('boards', 'addColumn')
  const updateColumn = useApiMutation('boards', 'updateColumn')
  const notifyRepeat = useRepeatToast()
  const removeColumn = useApiMutation('boards', 'removeColumn', {
    successMessage: 'Колонку видалено',
    onSuccess: notifyRepeat
  })
  const createCard = useApiMutation('cards', 'create', { openInEdit: false })
  return {
    addColumn: (title, onAdded) =>
      addColumn.mutate({ boardId, input: { title } }, { onSuccess: onAdded }),
    addingColumn: addColumn.isPending,
    updateColumn: (id, patch) => updateColumn.mutate({ id, patch }),
    removeColumn: (id, moveCardsTo) => removeColumn.mutate({ id, moveCardsTo }),
    createCard: (columnId, title, onCreated) =>
      createCard.mutate({ boardId, columnId, title }, { onSuccess: onCreated }),
    creatingIn: createCard.isPending ? (createCard.variables?.columnId ?? null) : null
  }
}
