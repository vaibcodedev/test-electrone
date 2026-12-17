import { CircleCheck } from 'lucide-react'
import type { Problem, ProblemPatch } from '@shared/domain/problems'
import { useApiMutation } from '@/api/query'
import { defineRecordMenu } from '@/components/common/record-menu'
import { useOpenItem, useTagsSubmenu, useTrashItem } from '@/components/common/record-menu'

/** A problem's right click and «⋯». */
export const problemMenu = defineRecordMenu<Problem, { onOpen: () => void }>({
  title: (f) => f.title,
  entity: (f) => ({ type: 'problem', id: f.id }),
  useGroups(f, { onOpen }) {
    const ref = { type: 'problem' as const, id: f.id }
    const update = useApiMutation('problems', 'update')
    const save = (patch: ProblemPatch): void => update.mutate({ id: f.id, patch })
    return {
      open: [useOpenItem(ref, onOpen)],
      state: [
        {
          label: 'Вирішено',
          icon: CircleCheck,
          on: f.resolved,
          run: () => save({ resolved: !f.resolved })
        },
        useTagsSubmenu(f.tags, (tagIds) => save({ tagIds }))
      ],
      danger: [useTrashItem('problems', ref, 'Проблему переміщено в кошик')]
    }
  }
})
