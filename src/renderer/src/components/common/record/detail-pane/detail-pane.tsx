import {
  Fragment,
  useContext,
  useMemo,
  useState,
  type ReactElement,
  type ReactNode,
  type RefObject
} from 'react'
import type { EntityRef } from '@shared/domain/common'
import { cn } from '@/lib/utils'
import { Card } from '@/components/ui/card'
import { Separator } from '@/components/ui/separator'
import { useUi } from '@/stores/ui-store'
import { CurrentRecordContext } from '@/hooks/record/use-current-record'
import { useDiscardDraftOnLeave } from '@/hooks/form/use-discard-draft'
import { useHoldWhileInvalid } from '@/hooks/form/use-hold-while-invalid'
import { useEditingMark } from '@/hooks/record/use-editing-mark'
import { flushAllAutosaves } from '@/hooks/form/use-autosave'
import { DetailEnterContext, DetailExpandContext } from '@/components/layouts/master-detail'
import { ExpandButton } from '../expand-button'
import { EditHintText } from '../detail-mode'
import { DetailModeContext, type DetailMode } from '../detail-mode-model'
import { useRecordMode } from '../use-record-mode'
import { usePublishMode } from './sheet-mode'
import { RecordActions } from '../record-actions'
import { useTrashAndClose } from './use-trash-and-close'
import { useKeyboardOpenFocus } from './use-keyboard-open-focus'

const DEFAULT_EMPTY_HINT = (
  <>
    Опису й подробиць поки немає. <EditHintText />
  </>
)

/** Detail pane chrome (shadcn Card): header with pin/delete/close, scrollable body, optional aside. */
export function DetailPane({
  entity,
  onClose,
  onDelete,
  headerExtra,
  children,
  aside,
  className,
  emptyHint = DEFAULT_EMPTY_HINT,
  footer,
  modeRef
}: {
  entity: EntityRef
  onClose: () => void
  /** Moves the record to the trash — and only that: the pane closes itself afterwards (onClose), if still open. */
  onDelete?: () => void
  headerExtra?: ReactNode
  children: ReactNode
  aside?: ReactNode
  className?: string
  /** View-mode line for a record with only a title; `false` when the module's own empty sections already say it. */
  emptyHint?: ReactNode | false
  /**
   * Body sections that belong below the empty hint (a company's vacancies): the hint then sits right under the
   * title. Note: a filled field inside (data-has-content, data-view, an image) hides the hint like the body's own.
   */
  footer?: ReactNode
  /** In a Dialog or Sheet: the overlay reads the mode through it (guardSheet — Esc leaves editing first). */
  modeRef?: RefObject<DetailMode | null>
}): ReactElement {
  const leaving = useUi((s) => !!s.leaving[entity.id])
  // View first; a record created a moment ago opens straight in edit mode. Snapshot → «Скасувати».
  const mode = useRecordMode(entity.id, entity.type)
  const { editing } = mode
  // A type that saves itself (saveModel 'auto'): no empty drafts to discard, «На всю сторінку», text at reading width.
  const auto = !!mode.auto
  const expand = useContext(DetailExpandContext)
  const expanded = auto && !!expand?.expanded
  // Another record's place beside the list (A → B): no entry motion, the content changes in place.
  const enter = useContext(DetailEnterContext)
  usePublishMode(modeRef, mode)
  // A field with an error anywhere in the pane holds «Зберегти» (and the autosaves) until it is fixed.
  const [root, setRoot] = useState<HTMLDivElement | null>(null)
  useHoldWhileInvalid(root, editing ? mode.holdInvalid : undefined)
  useEditingMark(editing && !auto)
  const current = useMemo(() => ({ type: entity.type, id: entity.id }), [entity.type, entity.id])
  // Closing an untouched empty draft discards it (server re-checks, so a late autosave wins).
  useDiscardDraftOnLeave(entity.type, entity.id, 'detail-pane', !auto)
  const remove = useTrashAndClose(entity, onDelete, onClose)
  useKeyboardOpenFocus(root, entity.id)
  return (
    // Visible edge + soft shadow + enter motion: the pane reads as a layer above the list, not part of it.
    // The shadow fits the panel's 4px of room (MasterDetail): a 40px blur was cut square at the rounded corners.
    <Card
      ref={setRoot}
      data-detail-mode={editing ? 'edit' : 'view'}
      data-save-model={auto ? 'auto' : undefined}
      // `auto`: leaving a field saves it at once, not 600 ms later.
      onBlur={auto ? flushAllAutosaves : undefined}
      className={cn(
        enter && 'animate-pane',
        'min-h-0 flex-1 gap-0 overflow-hidden bg-card py-0 shadow-[0_1px_3px_-1px_rgb(0_0_0/0.22)] border border-foreground/12',
        leaving && 'pointer-events-none animate-leave',
        className
      )}
    >
      <DetailModeContext.Provider value={mode}>
        <CurrentRecordContext.Provider value={current}>
          <RecordActions
            entity={entity}
            mode={mode}
            extra={headerExtra}
            onDelete={remove}
            onClose={onClose}
            tools={
              auto && expand && <ExpandButton expanded={expand.expanded} onToggle={expand.toggle} />
            }
            escCloses={!expanded}
            className="px-4 py-2.5"
            // The icons of the first row sit in px-4 (their glyphs line up with the body's px-6); a second row of
            // buttons and selects lines up with the title and the body's right edge.
            extrasClassName="px-2"
          />
          <Separator />
          {/* A narrow pane (it may shrink to 420px) puts the aside under the body instead of squeezing both. */}
          <div className="@container min-h-0 flex-1">
            {/* Wide: body and aside scroll on their own and the row stays overflow:visible — a hidden overflow here
              still reserved a second scrollbar lane (globals.css gutter rule) right of the aside. Narrow, this box
              scrolls body and aside together and keeps its lane always (the base rule lets it go, the body's class
              reads as a scroll area): a section loading late made it overflow, and the lane narrowed everything by 8px. */}
            <div
              className={cn(
                'flex h-full flex-col [scrollbar-gutter:stable]',
                aside &&
                  (auto
                    ? '@max-4xl:overflow-y-auto @4xl:flex-row'
                    : '@max-2xl:overflow-y-auto @2xl:flex-row')
              )}
            >
              <div
                data-detail-body
                className={cn(
                  'min-w-0 px-6 py-5',
                  !aside
                    ? 'flex-1 overflow-y-auto'
                    : auto
                      ? '@4xl:flex-1 @4xl:overflow-y-auto'
                      : '@2xl:flex-1 @2xl:overflow-y-auto'
                )}
              >
                {/* Remounted when changes are thrown away: no typed-but-unsaved text in a field's own state survives.
                  Over the whole page the text keeps a reading width. */}
                <div className={cn(expanded && 'mx-auto max-w-[72ch]')}>
                  <Fragment key={`body:${entity.id}:${mode.epoch}`}>{children}</Fragment>
                </div>
                {/* Shown by CSS only in view mode when the body holds no filled field (globals.css → «only a title»). */}
                {emptyHint !== false && (
                  <p data-empty-hint className="mt-4 text-body text-muted-foreground">
                    {emptyHint}
                  </p>
                )}
                <Fragment key={`footer:${entity.id}:${mode.epoch}`}>{footer}</Fragment>
              </div>
              {aside && (
                <>
                  <Separator
                    orientation="vertical"
                    className={cn('hidden', auto ? '@4xl:block' : '@2xl:block')}
                  />
                  {/* Under the body (narrow pane) it lines up with the body's px-6; beside it, a column of its own.
                    `auto` keeps the text full width longer: the column goes beside it only from @4xl. */}
                  <aside
                    className={cn(
                      'w-full shrink-0 border-t px-6 py-5',
                      auto
                        ? '@4xl:w-64 @4xl:overflow-y-auto @4xl:border-t-0 @4xl:px-4'
                        : '@2xl:w-64 @2xl:overflow-y-auto @2xl:border-t-0 @2xl:px-4'
                    )}
                  >
                    <Fragment key={mode.epoch}>{aside}</Fragment>
                  </aside>
                </>
              )}
            </div>
          </div>
        </CurrentRecordContext.Provider>
      </DetailModeContext.Provider>
    </Card>
  )
}
