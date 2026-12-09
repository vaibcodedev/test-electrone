import { useLayoutEffect, useRef, type RefObject } from 'react'
import { focusIfAble, focusLost, recordTitle } from '@/lib/ui/focus'

/** The first field of a record without an InlineTitle. */
const FIELD =
  'input:not([type=hidden]):not(:disabled), textarea:not(:disabled), [contenteditable="true"]'

/** The record the toggle belongs to: its `data-detail-mode` box, or the nearest ancestor holding one (a board). */
function modeRoot(el: Element): Element | null {
  const own = el.closest('[data-detail-mode]')
  if (own) return own
  for (let n = el.parentElement; n; n = n.parentElement) {
    const inner = n.querySelector('[data-detail-mode]')
    if (inner) return inner
  }
  return null
}

/**
 * «Редагувати», «Зберегти» and «Скасувати» go away with the mode they belong to, and focus fell to <body>: into
 * editing it goes to the record's name (else its first field), out of it to «Редагувати». Only focus that was lost
 * or stayed inside the record moves, and focus on a list row or a button (E pressed from the list): only someone
 * typing in a field of another place keeps it. A record created a moment ago focuses its name itself (InlineTitle).
 */
export function useModeFocus(
  editing: boolean,
  fresh: boolean | undefined
): RefObject<HTMLSpanElement | null> {
  const box = useRef<HTMLSpanElement>(null)
  const was = useRef(editing)
  useLayoutEffect(() => {
    if (was.current === editing) return
    was.current = editing
    const own = box.current
    const root = own && modeRoot(own)
    if (!own || !root) return
    const active = document.activeElement
    const typingElsewhere =
      active instanceof HTMLElement && active.matches(FIELD) && !root.contains(active)
    if (typingElsewhere && !focusLost()) return
    if (!editing) return void focusIfAble(own.querySelector('[data-edit-detail]'))
    if (fresh) return
    // A field the click itself landed in keeps the focus.
    if (active instanceof HTMLElement && active.matches(FIELD) && root.contains(active)) return
    focusIfAble(recordTitle(root) ?? root.querySelector(FIELD))
  }, [editing, fresh])
  return box
}
