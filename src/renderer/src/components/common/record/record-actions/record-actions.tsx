import type { ReactElement, ReactNode } from 'react'
import { Trash2, X } from 'lucide-react'
import type { EntityRef } from '@shared/domain/common'
import { cn } from '@/lib/utils'
import { EditToggle } from '../detail-mode'
import type { DetailMode } from '../detail-mode-model'
import { PinButtons } from '../pin-buttons'
import { Confirm } from '@/components/common/feedback/confirm'
import { IconAction } from '@/components/common/actions/icon-action'
import { BackFitContext } from '../back-link'
import { useHeaderFit } from './use-header-fit'
import { trashQuestion, useDeleteQuestion } from '@/hooks/record/use-delete-question'

/**
 * Record header actions in one fixed order (DetailPane, record sheets, record pages): back (a page of its own) →
 * pin/favourite → module extras → (gap) → trash → «Редагувати» / «Скасувати»·«Зберегти» → ✕.
 * When the extras don't fit in that one row at their natural width (useHeaderFit), they take a second row of their
 * own; back, pin, trash, edit and ✕ always stay in the first (narrower still, «Редагувати» / «Скасувати» /
 * «Зберегти» keep only their icons — EditToggle — and the way back drops its parent record, then its word — BackLink).
 * Without `onClose` (a record that is a page of its own) there is no ✕; `back` (BackLink) leads to the list instead.
 */
export function RecordActions({
  entity,
  mode,
  back,
  extra,
  onDelete,
  onClose,
  tools,
  escCloses = true,
  className,
  extrasClassName
}: {
  entity: EntityRef
  mode: DetailMode
  /** The way back from a record page (BackLink): first in the row, never between two rows of actions. */
  back?: ReactNode
  /** Module actions: a status Select, buttons, a short label (truncate). */
  extra?: ReactNode
  /** «У кошик». Asks first when something goes along or stays without the record (`trashQuestion`). */
  onDelete?: () => void
  onClose?: () => void
  /** Before ✕: the pane's own view controls («На всю сторінку»). */
  tools?: ReactNode
  /** false — Esc goes to another control of the header first (a record over the whole page shrinks back first). */
  escCloses?: boolean
  className?: string
  /** The second row of extras, when the header is wider than the body under it (DetailPane: px-4 over px-6). */
  extrasClassName?: string
}): ReactElement {
  const hasExtra = extra != null && extra !== false
  const hasBack = back != null && back !== false
  const [fit, rowRef, leadRef, backRef, extrasRef, endRef] = useHeaderFit(hasExtra, hasBack)
  const { below } = fit
  const question = useDeleteQuestion()
  // Esc closes from ✕ unless an explicit record is being edited (Esc leaves editing then); `auto` is never «in edit».
  const escHere = escCloses && (!mode.editing || !!mode.auto)
  const trash = onDelete && (
    <IconAction
      size="icon-sm"
      label="У кошик"
      onClick={() => question.ask(trashQuestion(entity), onDelete)}
    >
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
            // The way back fits by what it shows (useHeaderFit); only a long parent name is cut with «…».
            below && 'col-start-1 row-start-1'
          )}
        >
          {hasBack && (
            <div ref={backRef} className="mr-2 flex min-w-0">
              <BackFitContext.Provider value={fit.back}>{back}</BackFitContext.Provider>
            </div>
          )}
          <PinButtons entity={entity} className="shrink-0" />
        </div>
        {hasExtra && (
          <div
            className={cn(
              'flex min-w-0 has-[>:empty]:hidden',
              below ? cn('col-span-3 row-start-2', extrasClassName) : 'shrink-0'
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
          {trash}
          {question.confirm && <Confirm {...question.confirm} />}
          {/* E edits, Esc leaves edit mode first and closes the record on the second press. */}
          <EditToggle mode={mode} onClose={onClose} />
          {tools}
          {onClose && (
            <IconAction
              size="icon-sm"
              label="Закрити"
              shortcut={escHere ? 'Esc' : undefined}
              data-close-detail={escHere || undefined}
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
