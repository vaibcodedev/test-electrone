import { useRef, type ReactElement } from 'react'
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
import { DisabledHint } from '@/components/common/form/disabled-hint'
import { backToRecord, focusIfAble, recordScope, rescueFocus } from '@/lib/ui/focus'

/**
 * «Зберегти зміни?» dialog for exit / confirmClose; mounted once in AppShell. Esc = keep editing. While a field shows
 * an error (or an inline form is open) «Зберегти» is off with the reason, and the text says Esc goes back to fix it.
 * Focus opens on «Зберегти» (Radix puts it on Cancel, which is «Не зберігати» here: Enter threw the edit away); when
 * saving is blocked, on the dialog itself, so Enter does nothing. It goes back to the field Esc came from, or to
 * «Редагувати» once the record is no longer being edited.
 */
export function CloseConfirmHost(): ReactElement {
  const ask = useUi((s) => s.closeAsk)
  const clear = useUi((s) => s.askClose)
  // A record created a moment ago isn't reverted by «Не зберігати» but not created at all (exit / confirmClose).
  const fresh = ask?.fresh === true
  const blocked = ask?.blocked
  const back = useRef<{ from?: HTMLElement | null; scope: Element | null } | null>(null)
  const discard = fresh
    ? '«Не зберігати» не створить запис.'
    : '«Не зберігати» поверне все як було до «Редагувати».'
  // What to fix, the way back to it, and what the other choice does.
  const blockedText = fresh
    ? 'або оберіть «Не зберігати»: запис не буде створено.'
    : 'або оберіть «Не зберігати»: усе стане як було до «Редагувати».'
  return (
    <AlertDialog open={!!ask} onOpenChange={(o) => !o && clear(null)}>
      <AlertDialogContent
        onOpenAutoFocus={(e) => {
          e.preventDefault()
          back.current = { from: ask?.returnTo, scope: recordScope(ask?.returnTo) }
          const content = e.currentTarget as HTMLElement
          const keep = content.querySelector<HTMLElement>('[data-close-keep]:not(:disabled)')
          if (keep) keep.focus()
          else content.focus({ preventScroll: true, focusVisible: false } as FocusOptions)
        }}
        onCloseAutoFocus={(e) => {
          const b = back.current
          back.current = null
          if (!b) return
          e.preventDefault()
          // Saving or reverting may still be on its way: the field now, «Редагувати» once it is over.
          const target = (): Element | null => backToRecord(b.from, b.scope)
          if (!focusIfAble(target())) rescueFocus(target, { ms: 1500 })
        }}
      >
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
              <AlertDialogAction data-close-keep disabled>
                Зберегти
              </AlertDialogAction>
            </DisabledHint>
          ) : (
            <AlertDialogAction
              data-close-keep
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
