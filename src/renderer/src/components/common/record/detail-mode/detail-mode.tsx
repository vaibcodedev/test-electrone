import type { ReactElement, ReactNode } from 'react'
import { Check, Pencil, Undo2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Kbd } from '@/components/ui/kbd'
import { cn } from '@/lib/utils'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import type { DetailMode } from '../detail-mode-model'
import { DisabledHint } from '@/components/common/form/disabled-hint'
import { useModeFocus } from './use-mode-focus'
import { SaveStatus } from '../save-status'

/**
 * «Редагувати» in view mode; «Скасувати» + «Зберегти» while editing. E edits, Esc leaves editing
 * (asks «Зберегти зміни?» when something changed). `onClose` closes the record after cancelling a new one.
 * «Зберегти» is off — with the reason in its tooltip (DisabledHint) — until something changed, while a field shows
 * an error and while an inline form is open.
 * In a narrow RecordActions row (container rec) the buttons keep their icon and hide the word (still read aloud),
 * instead of wrapping ✕ onto a line of its own.
 * The buttons of one mode go with it: focus moves to the name on «Редагувати», back to «Редагувати» on leaving.
 */
export function EditToggle({
  mode,
  onClose
}: {
  mode: DetailMode
  onClose?: () => void
}): ReactElement {
  const box = useModeFocus(mode.editing, mode.fresh)
  return (
    // contents: the buttons stay items of the row; the box only marks whose focus moves (useModeFocus).
    <span ref={box} className="contents">
      <ToggleButtons mode={mode} onClose={onClose} />
    </span>
  )
}

function ToggleButtons({
  mode,
  onClose
}: {
  mode: DetailMode
  onClose?: () => void
}): ReactElement {
  // A record that saves itself has no «Редагувати» / «Зберегти» / «Скасувати»: only its saving state.
  if (mode.auto)
    return (
      <SaveStatus state={mode.saveState ?? { status: 'idle', savedAt: 0 }} onRevert={mode.revert} />
    )
  if (!mode.editing)
    return (
      <Tooltip>
        <TooltipTrigger asChild>
          <Button variant="soft" size="sm" data-edit-detail onClick={() => mode.setEditing(true)}>
            <Pencil /> <span className="@max-xs/rec:sr-only">Редагувати</span>
          </Button>
        </TooltipTrigger>
        <TooltipContent>Редагувати · E</TooltipContent>
      </Tooltip>
    )
  const block = mode.saveBlock
  return (
    <span className="flex items-center gap-1">
      {/* Esc target for the global shortcut layer: invisible, but not display:none (offsetParent check). */}
      <Button
        variant="ghost"
        size="sm"
        tabIndex={-1}
        aria-hidden
        className="sr-only"
        data-close-detail
        onClick={() => (mode.exit ? mode.exit(onClose) : mode.setEditing(false))}
      />
      {mode.cancel && (
        <Tooltip>
          <TooltipTrigger asChild>
            <Button variant="soft" size="sm" onClick={() => void mode.cancel?.(onClose)}>
              <Undo2 /> <span className="@max-md/rec:sr-only">Скасувати</span>
            </Button>
          </TooltipTrigger>
          {/* A record created a moment ago is not reverted but discarded («Запис не створено»). */}
          <TooltipContent>
            {mode.fresh ? 'Не створювати запис' : 'Повернути все як було до «Редагувати»'}
          </TooltipContent>
        </Tooltip>
      )}
      {block ? (
        // Off with the reason on hover and on focus: a disabled button gets neither, its wrapper does.
        <DisabledHint reason={block}>
          <Button variant="lime" size="sm" data-save disabled>
            <Check /> <span className="@max-md/rec:sr-only">Зберегти</span>
          </Button>
        </DisabledHint>
      ) : (
        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              variant="lime"
              size="sm"
              data-save
              onClick={() => void (mode.save ? mode.save() : mode.setEditing(false))}
            >
              <Check /> <span className="@max-md/rec:sr-only">Зберегти</span>
            </Button>
          </TooltipTrigger>
          {/* No «· Esc»: Esc leaves editing and asks «Зберегти зміни?», it doesn't save. */}
          <TooltipContent>Зберегти й повернутися до перегляду</TooltipContent>
        </Tooltip>
      )}
    </span>
  )
}

/** «Натисніть «Редагувати» або E, щоб …» — the one wording of «fill this in» (DetailPane's empty hint too). */
export function EditHintText({ action = 'додати' }: { action?: string }): ReactElement {
  return (
    <>
      Натисніть «Редагувати» або <Kbd>E</Kbd>, щоб {action}.
    </>
  )
}

/**
 * An empty section in view mode: what is missing + how to add it («Етапів ще немає. Натисніть «Редагувати» або E,
 * щоб додати.»). `children` is the first sentence, with its full stop.
 */
export function EditHint({
  children,
  action,
  className
}: {
  children: ReactNode
  action?: string
  className?: string
}): ReactElement {
  return (
    <p className={cn('text-body leading-relaxed text-muted-foreground', className)}>
      {children} <EditHintText action={action} />
    </p>
  )
}
