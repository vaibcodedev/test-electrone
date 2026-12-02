import { CircleCheck, ExternalLink, Pencil, Trash2 } from 'lucide-react'
import { openUrl } from '@/lib/platform/open-url'
import { defineRecordMenu, type ConfirmSpec } from './model'

/**
 * What a plain row offers (Фінанси: expense, regular payment, income, withdrawal; a debt's history; a plan's
 * fact): its own buttons' actions. Rows are not entities: no pins, no trash.
 */
export interface RowActions {
  onEdit: () => void
  onRemove: () => void
  /** Deleting is for good: always asked first. */
  removeConfirm: ConfirmSpec
  /** A regular payment's month: «Оплачено» on/off; a regular income's — `label` «Отримано». */
  paid?: { on: boolean; toggle: () => void; label?: string }
  url?: string
}

/** Right click on such a row: the row's own actions. */
export const rowMenu = defineRecordMenu<{ title: string }, RowActions>({
  title: (r) => r.title,
  useGroups(_r, { onEdit, onRemove, removeConfirm, paid, url }) {
    return {
      open: [
        { label: 'Змінити', icon: Pencil, run: onEdit },
        !!url && { label: 'Відкрити сайт', icon: ExternalLink, run: () => void openUrl(url) }
      ],
      state: [
        !!paid && {
          label: paid.label ?? 'Оплачено',
          icon: CircleCheck,
          on: paid.on,
          run: paid.toggle
        }
      ],
      danger: [
        {
          label: 'Видалити',
          icon: Trash2,
          destructive: true,
          confirm: removeConfirm,
          run: onRemove
        }
      ]
    }
  }
})
