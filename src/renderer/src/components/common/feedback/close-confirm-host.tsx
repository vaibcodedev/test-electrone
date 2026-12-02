import type { ReactElement } from 'react'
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
