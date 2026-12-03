import { Pencil, Trash2 } from 'lucide-react'
import type { TimeRecord } from '@shared/domain/time'
import { useApiMutation } from '@/api/query'
import { fmtDay } from '@/lib/format/format'
import { defineRecordMenu } from '@/components/common/record-menu'
import { fmtDuration } from './time-range'

/** A time record's right click in the history: the same two actions as its buttons. */
export const timeRecordMenu = defineRecordMenu<TimeRecord, { onEdit: () => void }>({
  title: (e) => e.description || `${fmtDay(e.startedAt)}, ${fmtDuration(e.minutes)}`,
  useGroups(e, { onEdit }) {
    const remove = useApiMutation('timer', 'remove')
    return {
      open: [{ label: 'Змінити', icon: Pencil, run: onEdit }],
      danger: [
        {
          label: 'Видалити',
          icon: Trash2,
          destructive: true,
          confirm: {
            title: `Видалити запис ${fmtDuration(e.minutes)}?`,
            description: 'Відновити не можна.',
            confirmLabel: 'Видалити'
          },
          run: () => remove.mutate(e.id)
        }
      ]
    }
  }
})
