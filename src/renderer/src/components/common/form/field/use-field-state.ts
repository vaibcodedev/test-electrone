import {
  useCallback,
  useContext,
  useLayoutEffect,
  useRef,
  useState,
  type FocusEvent,
  type RefObject
} from 'react'
import { afterPress } from '@/lib/motion/after-press'
import { isBlankRequired } from '@/lib/form/form-validity'
import { FormAttemptContext } from '@/hooks/form/use-field-control'

type Counted = { length: number; max?: number }

/**
 * The length a Field shows next to its label: `count` from the caller, else the control's own report of its length
 * (useFieldCount), so every limited field shows its limit.
 */
export function useReportedCount(count: Counted | undefined): {
  shown: Counted | null
  report: (length: number, max: number) => void
} {
  const [reported, setReported] = useState<{ length: number; max: number } | null>(null)
  const report = useCallback((length: number, max: number) => {
    setReported((p) => (p && p.length === length && p.max === max ? p : { length, max }))
  }, [])
  return { shown: count ?? reported, report }
}

/** Text entry the focus may go to: moving there from an empty required field is leaving it. */
const TEXT_ENTRY =
  'textarea, [contenteditable="true"], input:not([type=checkbox], [type=radio], [type=button], [type=submit], [type=range], [type=color], [type=file], [type=hidden])'

/**
 * Whether a blur from a field is the person leaving it. Typed in it — any blur. Not typed (the cursor was only put
 * there, often by the dialog's autofocus) — only when the focus goes on to another text field: opening a date
 * picker, a Select or a type switch in the same form is not leaving the name empty, and it turned the field red the
 * moment the form was opened. The form's own reason («Заповніть: Назва») says it all the same.
 */
export function leavesField(e: FocusEvent, box: HTMLElement | null, typed: boolean): boolean {
  const to = e.relatedTarget
  if (to instanceof Node && box?.contains(to)) return false
  if (typed) return true
  return (
    to instanceof HTMLElement &&
    to.matches(TEXT_ENTRY) &&
    !to.closest('[data-radix-popper-content-wrapper]')
  )
}

/**
 * «Заповніть це поле» of a `required` Field left empty: told once left (leavesField) or after a submit try. Only with `required`
 * here — a control marked required by its form alone (an error row of its own, the English quick form) is gated
 * (useFormGate) but not told here.
 */
export function useRequiredMissing(required: boolean | undefined): {
  box: RefObject<HTMLDivElement | null>
  missing: string | undefined
  onBlur: (e: FocusEvent) => void
  onInput: () => void
} {
  const box = useRef<HTMLDivElement>(null)
  const attempted = useContext(FormAttemptContext)
  const [touched, setTouched] = useState(false)
  const [blank, setBlank] = useState(false)
  const checkBlank = useCallback((): void => {
    const el = box.current
    setBlank(
      !!required && !!el && [...el.querySelectorAll('input, textarea')].some(isBlankRequired)
    )
  }, [required])
  useLayoutEffect(() => {
    if (attempted) checkBlank()
  }, [attempted, checkBlank])
  // A value set by the program, not typed, fires no input event, so the field is read again after each render. Filled
  // by the program (a form filled by ШІ): a shown «Заповніть це поле» goes. Emptied by the program (the form reset for
  // the next entry after «Додати»): the field is quiet again, as if never touched — not red at once.
  // No dependency list on purpose: what changed is the DOM of the children, which no prop or state here names. The
  // updates settle — setTouched(false) only from true, setBlank to the value just read.
  const typed = useRef(false)
  // Typed in since it was last quiet (opened, or emptied by the program): any blur then is leaving it.
  const edited = useRef(false)
  const wasBlank = useRef<boolean | null>(null)
  const recheckAfterRender = (): void => {
    const el = box.current
    const now =
      !!required && !!el && [...el.querySelectorAll('input, textarea')].some(isBlankRequired)
    const emptiedByProgram = now && wasBlank.current === false && !typed.current
    wasBlank.current = now
    typed.current = false
    if (emptiedByProgram) edited.current = false
    if (emptiedByProgram && touched) {
      setTouched(false)
      setBlank(false)
    } else if (touched || attempted) setBlank(now)
  }
  useLayoutEffect(recheckAfterRender)
  return {
    box,
    missing: (touched || attempted) && blank ? 'Заповніть це поле' : undefined,
    onBlur: (e) => {
      if (!required || !leavesField(e, box.current, edited.current)) return
      // After the click that moved focus away: the error line must not move what is being clicked.
      afterPress(() => {
        setTouched(true)
        checkBlank()
      }, box.current)
    },
    onInput: () => {
      typed.current = true
      edited.current = true
      if (touched || attempted) checkBlank()
    }
  }
}
