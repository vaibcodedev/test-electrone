import type { ReactElement, ReactNode } from 'react'
import { Trash2, X } from 'lucide-react'
import type { EntityRef } from '@shared/domain/common'
import { cn } from '@/lib/utils'
import { EditToggle } from '../detail-mode'
import type { DetailMode } from '../detail-mode-model'
import { PinButtons } from '../pin-buttons'
import { Confirm } from '@/components/common/feedback/confirm'
import { IconAction } from '@/components/common/actions/icon-action'
import { useExtrasRow } from './use-extras-row'

/**
 * Record header actions in one fixed order (DetailPane, record sheets, record pages): back (a page of its own) →
 * pin/favourite → module extras → (gap) → trash → «Редагувати» / «Скасувати»·«Зберегти» → ✕.
 * When the extras don't fit in that one row at their natural width (useExtrasRow), they take a second row of their
 * own; back, pin, trash, edit and ✕ always stay in the first (narrower still, «Редагувати» / «Скасувати» /
 * «Зберегти» keep only their icons — EditToggle).
 * Without `onClose` (a record that is a page of its own) there is no ✕; `back` (BackLink) leads to the list instead.
 */
export function RecordActions({
  entity,
  mode,
  back,
  extra,
  onDelete,
  deleteConfirm,
  onClose,
  className
}: {
  entity: EntityRef
  mode: DetailMode
  /** The way back from a record page (BackLink): first in the row, never between two rows of actions. */
  back?: ReactNode
  /** Module actions: a status Select, buttons, a short label (truncate). */
  extra?: ReactNode
  onDelete?: () => void
  /** Ask before the trash (a cascade, a whole board): the module's own question and button text. */
  deleteConfirm?: { title: string; description?: ReactNode; confirmLabel?: string }
  onClose?: () => void
  className?: string
}): ReactElement {
  const hasExtra = extra != null && extra !== false
  const [below, rowRef, leadRef, extrasRef, endRef] = useExtrasRow(hasExtra)
  const trash = onDelete && (
    <IconAction size="icon-sm" label="У кошик" onClick={deleteConfirm ? undefined : onDelete}>
      <Trash2 />
    </IconAction>
  )
  return (
    // The container is the outer box and the row is inside it: a container query never styles the container itself
    // (EditToggle turns to icons by `@container/rec`).
    // One row: lead · extras · gap · end. Extras below: a grid — the lead (its breadcrumb truncates) and the end on
    // the first line, the extras on a full-width second one; the DOM order (and Tab) stays lead → extras → end.
    <div className={cn('@container/rec min-w-0', className)}>
      <div
        ref={rowRef}
        className={cn(
          'items-center gap-2',
          below ? 'grid grid-cols-[minmax(0,max-content)_1fr_auto]' : 'flex'
        )}
      >
        <div
          ref={leadRef}
          className={cn(
            'flex min-w-0 items-center gap-2',
            // Beside extras the lead keeps its natural width (it is measured); alone, a long breadcrumb truncates.
            below ? 'col-start-1 row-start-1' : hasExtra && 'shrink-0'
          )}
        >
          {back && <div className="mr-2 flex min-w-0">{back}</div>}
          <PinButtons entity={entity} className="shrink-0" />
        </div>
        {hasExtra && (
          <div
            className={cn(
              'flex min-w-0 has-[>:empty]:hidden',
              below ? 'col-span-3 row-start-2' : 'shrink-0'
            )}
          >
            {/* Natural width (w-max) so it can be measured; never wider than its row: a long button («Перетворити на
                дошку» in a narrow pane) wraps its words inside the pill instead of being cut at the pane's edge. */}
            <div
              ref={extrasRef}
              className="flex w-max max-w-full min-w-0 flex-wrap items-center gap-2 *:max-w-full *:data-[slot=button]:h-auto *:data-[slot=button]:min-h-8 *:data-[slot=button]:py-1 *:data-[slot=button]:whitespace-normal"
            >
              {extra}
            </div>
          </div>
        )}
        {!below && <div className="flex-1" />}
        <div
          ref={endRef}
          className={cn('flex shrink-0 items-center gap-2', below && 'col-start-3 row-start-1')}
        >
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
    </div>
  )
}
