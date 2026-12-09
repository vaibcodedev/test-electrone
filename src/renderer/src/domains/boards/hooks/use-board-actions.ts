import { useNavigate } from 'react-router'
import { useApiMutation } from '@/api/query'
import type { BoardActions } from '../model/actions'

/** The board's own changes from its header: title, archive, the trash (then back to the list). */
export function useBoardActions(boardId: string): BoardActions {
  const navigate = useNavigate()
  const update = useApiMutation('boards', 'update')
  const remove = useApiMutation('boards', 'remove', {
    successMessage: 'Дошку переміщено в кошик',
    trashUndo: 'board',
    onSuccess: () => {
      navigate('/boards')
    }
  })
  return {
    rename: (title) => update.mutate({ id: boardId, patch: { title } }),
    setArchived: (archived) => update.mutate({ id: boardId, patch: { archived } }),
    remove: () => remove.mutate(boardId)
  }
}
