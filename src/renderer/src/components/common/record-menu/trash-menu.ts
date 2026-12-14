import { RotateCcw, Trash2 } from 'lucide-react'
import type { TrashItem } from '@shared/domain/system'
import { purgeQuestion } from '@/hooks/record/use-delete-question'
import { defineRecordMenu } from './model'

/**
 * A row of «Кошик»: the page's own two actions. Deleting for good asks first, with what goes along with the record
 * (`purgeQuestion`: a client's accesses, a project's payment stages…) — the same words as the row's own button.
 */
export const trashMenu = defineRecordMenu<
  TrashItem,
  {
    restore: (item: TrashItem) => void
    purge: (item: TrashItem) => void
  }
>({
  title: (i) => i.title,
  useGroups(i, { restore, purge }) {
    return {
      open: [{ label: 'Відновити', icon: RotateCcw, run: () => restore(i) }],
      danger: [
        {
          label: 'Видалити назавжди…',
          icon: Trash2,
          destructive: true,
          ask: () => purgeQuestion(i),
          run: () => purge(i)
        }
      ]
    }
  }
})
