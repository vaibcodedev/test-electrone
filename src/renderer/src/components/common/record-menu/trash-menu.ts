import { RotateCcw, Trash2 } from 'lucide-react'
import type { TrashItem } from '@shared/domain/system'
import { defineRecordMenu } from './model'

/**
 * A row of «Кошик»: the page's own two actions. Deleting for good asks first, in the page's words (`purgeText`: what
 * goes along with the record — a client's accesses).
 */
export const trashMenu = defineRecordMenu<
  TrashItem,
  {
    restore: (item: TrashItem) => void
    purge: (item: TrashItem) => void
    purgeText: (item: TrashItem) => string
  }
>({
  title: (i) => i.title,
  useGroups(i, { restore, purge, purgeText }) {
    return {
      open: [{ label: 'Відновити', icon: RotateCcw, run: () => restore(i) }],
      danger: [
        {
          label: 'Видалити назавжди',
          icon: Trash2,
          destructive: true,
          confirm: {
            title: 'Видалити назавжди?',
            description: purgeText(i),
            confirmLabel: 'Видалити назавжди'
          },
          run: () => purge(i)
        }
      ]
    }
  }
})
