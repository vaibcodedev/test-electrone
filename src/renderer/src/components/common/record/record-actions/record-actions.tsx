import type { ReactElement, ReactNode } from 'react'
import { Trash2, X } from 'lucide-react'
import type { EntityRef } from '@shared/domain/common'
import { cn } from '@/lib/utils'
import { EditToggle } from '../detail-mode'
import type { DetailMode } from '../detail-mode-model'
import { PinButtons } from '../pin-buttons'
import { Confirm } from '@/components/common/feedback/confirm'
import { IconAction } from '@/components/common/actions/icon-action'

/**
 * Record header actions in one fixed order (DetailPane, record sheets, record pages): pin/favourite →
 * module extras → (gap) → trash → «Редагувати» / «Скасувати»·«Зберегти» → ✕.
 * Narrower than @xl, the module extras take a second row of their own; trash, edit and ✕ stay on the right
 * (narrower still, «Редагувати» / «Скасувати» / «Зберегти» keep only their icons — EditToggle).
 * Without `onClose` (a record that is a page of its own) there is no ✕.
 */
export function RecordActions({
  entity,
  mode,
  extra,
  onDelete,
  deleteConfirm,
  onClose,
  className
}: {
  entity: EntityRef
  mode: DetailMode
  /** Module actions: a breadcrumb (truncate), a status Select, buttons. */
  extra?: ReactNode
  onDelete?: () => void
  /** Ask before the trash (a cascade, a whole board): the module's own question and button text. */
  deleteConfirm?: { title: string; description?: ReactNode; confirmLabel?: string }
  onClose?: () => void
  className?: string
}): ReactElement {
  const trash = onDelete && (
    <IconAction size="icon-sm" label="У кошик" onClick={deleteConfirm ? undefined : onDelete}>
      <Trash2 />
    </IconAction>
  )
  return (
    // Wide: one row that never wraps — the extras shrink (a breadcrumb truncates) and wrap inside their own slot.
    // Narrow: the extras move to a full-width second row instead of drawing over «Редагувати» and the trash.
    // The container is the outer box and the row is inside it: a container query never styles the container itself,
    // so `@xl/rec:flex-nowrap` on one element never applied and ✕ wrapped to a row of its own in edit mode.
    <div className={cn('@container/rec min-w-0', className)}>
      <div className="flex flex-wrap items-center gap-2 @xl/rec:flex-nowrap">
        <PinButtons entity={entity} />
        {/* No extra wider than its row: a long button («Перетворити на дошку» in a narrow pane) wraps its words
          inside the pill instead of being cut at the pane's edge. */}
        <div className="order-last flex min-w-0 basis-full flex-wrap items-center gap-2 empty:hidden *:max-w-full *:data-[slot=button]:h-auto *:data-[slot=button]:min-h-8 *:data-[slot=button]:py-1 *:data-[slot=button]:whitespace-normal @xl/rec:order-0 @xl/rec:basis-auto">
          {extra}
        </div>
        <div className="flex-1" />
        {onDelete && deleteConfirm ? (
          <Confirm
            {...deleteConfirm}
            confirmLabel={deleteConfirm.confirmLabel ?? 'У кошик'}
            onConfirm={onDelete}
          >
            {trash}
          </Confirm>
        ) : (
          trash
        )}
        {/* E edits, Esc leaves edit mode first and closes the record on the second press. */}
        <EditToggle mode={mode} onClose={onClose} />
        {onClose && (
          <IconAction
            size="icon-sm"
            label="Закрити"
            shortcut={mode.editing ? undefined : 'Esc'}
            data-close-detail={mode.editing ? undefined : true}
            onClick={() => (mode.confirmClose ? mode.confirmClose(onClose) : onClose())}
          >
            <X />
          </IconAction>
        )}
      </div>
    </div>
  )
}
