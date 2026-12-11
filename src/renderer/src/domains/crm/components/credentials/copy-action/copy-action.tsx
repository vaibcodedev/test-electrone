import { useEffect, useRef, useState, type ReactElement } from 'react'
import { Check, Copy } from 'lucide-react'
import { IconAction } from '@/components/common/actions/icon-action'

/** How long the ✓ stays after a copy. */
const DONE_MS = 1400

/**
 * An icon copy in an access card. Its `label` names what it copies («Скопіювати адресу», «Скопіювати: пароль») —
 * several bare «Скопіювати» in one card can't be told apart, by eye or by a screen reader. After a copy the icon turns
 * into ✓ for a moment (not colour alone; the toast says the words). Never disabled while showing it: copying again
 * is harmless, and a disabled button would drop the keyboard focus.
 */
export function CopyAction({
  label,
  onCopy,
  disabled
}: {
  label: string
  /** true — copied (copyText / copySecret say how it went and never throw). */
  onCopy: () => Promise<boolean>
  disabled?: boolean
}): ReactElement {
  const [done, setDone] = useState(false)
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  useEffect(() => () => clearTimeout(timer.current), [])
  return (
    <IconAction
      label={label}
      disabled={disabled}
      data-copied={done || undefined}
      onClick={async () => {
        if (!(await onCopy())) return
        clearTimeout(timer.current)
        setDone(true)
        timer.current = setTimeout(() => setDone(false), DONE_MS)
      }}
    >
      {done ? <Check /> : <Copy />}
    </IconAction>
  )
}
