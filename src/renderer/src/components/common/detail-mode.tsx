import { CurrentRecordContext } from '@/hooks/use-current-record'
import { Fragment, useMemo, useState, type ReactElement, type ReactNode } from 'react'
import { DetailModeContext, type DetailMode } from './detail-mode-model'

import { useHoldWhileInvalid } from '@/hooks/use-hold-while-invalid'
import { Check, Pencil, Undo2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Kbd } from '@/components/ui/kbd'
import { cn } from '@/lib/utils'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle
} from '@/components/ui/alert-dialog'
import { useUi } from '@/stores/ui-store'
import { DisabledHint } from './disabled-hint'

/** Wrap a custom record editor (sheet, page) so its fields follow the view/edit mode. */
export function RecordMode({
  mode,
  children
}: {
  mode: DetailMode
  children: ReactNode
}): ReactElement {
  // A record page (checklist, board, moodboard, vacancy…) is the «current record» like a DetailPane: the «[[»
  // menu leaves it out, so a text can't link to the record it belongs to (a link that opened nothing).
  const recordType = mode.record?.type
  const recordId = mode.record?.id
  const current = useMemo(
    () => (recordType && recordId ? { type: recordType, id: recordId } : null),
    [recordType, recordId]
  )
  // A field with an error inside holds «Зберегти» (and the autosaves) until it is fixed.
  const [root, setRoot] = useState<HTMLDivElement | null>(null)
  useHoldWhileInvalid(root, mode.editing ? mode.holdInvalid : undefined)
  return (
    <DetailModeContext.Provider value={mode}>
      <CurrentRecordContext.Provider value={current}>
        <div ref={setRoot} data-detail-mode={mode.editing ? 'edit' : 'view'} className="contents">
          <Fragment key={mode.epoch}>{children}</Fragment>
        </div>
      </CurrentRecordContext.Provider>
    </DetailModeContext.Provider>
  )
}

/**
 * «Редагувати» in view mode; «Скасувати» + «Зберегти» while editing. E edits, Esc leaves editing
 * (asks «Зберегти зміни?» when something changed). `onClose` closes the record after cancelling a new one.
 * «Зберегти» is off — with the reason in its tooltip (DisabledHint) — until something changed, while a field shows
 * an error and while an inline form is open.
 */
export function EditToggle({
  mode,
  onClose
}: {
  mode: DetailMode
  onClose?: () => void
}): ReactElement {
  if (!mode.editing)
    return (
      <Tooltip>
        <TooltipTrigger asChild>
          <Button variant="soft" size="sm" data-edit-detail onClick={() => mode.setEditing(true)}>
            <Pencil /> Редагувати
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
              <Undo2 /> Скасувати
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
            <Check /> Зберегти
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
              <Check /> Зберегти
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

/**
 * «Зберегти зміни?» dialog for exit / confirmClose; mounted once in AppShell. Esc = keep editing. While a field shows
 * an error (or an inline form is open) «Зберегти» is off with the reason, and the text says Esc goes back to fix it.
 */
export function CloseConfirmHost(): ReactElement {
  const ask = useUi((s) => s.closeAsk)
  const clear = useUi((s) => s.askClose)
  // A record created a moment ago isn't reverted by «Не зберігати» but not created at all (exit / confirmClose).
  const fresh = ask?.fresh === true
  const blocked = ask?.blocked
  const discard = fresh
    ? '«Не зберігати» не створить запис.'
    : '«Не зберігати» поверне все як було до «Редагувати».'
  // What to fix, the way back to it, and what the other choice does.
  const blockedText = fresh
    ? 'або оберіть «Не зберігати»: запис не буде створено.'
    : 'або оберіть «Не зберігати»: усе стане як було до «Редагувати».'
  return (
    <AlertDialog open={!!ask} onOpenChange={(o) => !o && clear(null)}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Зберегти зміни?</AlertDialogTitle>
          <AlertDialogDescription>
            {blocked
              ? `${blocked} (Esc — назад до правки) ${blockedText}`
              : fresh
                ? `Запис ще не збережено. ${discard}`
                : `Запис змінено, але зміни ще не збережено. ${discard}`}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel
            onClick={() => {
              ask?.discard()
              clear(null)
            }}
          >
            Не зберігати
          </AlertDialogCancel>
          {blocked ? (
            <DisabledHint reason={blocked}>
              <AlertDialogAction disabled>Зберегти</AlertDialogAction>
            </DisabledHint>
          ) : (
            <AlertDialogAction
              onClick={() => {
                ask?.keep()
                clear(null)
              }}
            >
              Зберегти
            </AlertDialogAction>
          )}
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}
