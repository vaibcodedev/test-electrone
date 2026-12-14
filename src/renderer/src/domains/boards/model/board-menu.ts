import { useNavigate } from 'react-router'
import { Archive } from 'lucide-react'
import type { BoardPatch, BoardSummary } from '@shared/domain/boards'
import { useApiMutation } from '@/api/query'
import { defineRecordMenu } from '@/components/common/record-menu'
import { useOpenItem, useTagsSubmenu, useTrashItem } from '@/components/common/record-menu'

/** A board tile's right click and «⋯». The trash asks when cards go along (as in the board's own menu). */
export const boardMenu = defineRecordMenu<BoardSummary>({
  title: (b) => b.title,
  entity: (b) => ({ type: 'board', id: b.id }),
  useGroups(b) {
    const navigate = useNavigate()
    const ref = { type: 'board' as const, id: b.id }
    const update = useApiMutation('boards', 'update')
    const save = (patch: BoardPatch): void => update.mutate({ id: b.id, patch })
    const trash = useTrashItem('boards', ref, 'Дошку переміщено в кошик')
    return {
      open: [useOpenItem(ref, () => navigate(`/boards/${b.id}`))],
      state: [
        {
          label: 'Архів',
          icon: Archive,
          on: b.archived,
          run: () => save({ archived: !b.archived })
        },
        useTagsSubmenu(b.tags, (tagIds) => save({ tagIds }))
      ],
      danger: [trash]
    }
  }
})
