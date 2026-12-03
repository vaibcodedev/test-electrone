import { useContext, type KeyboardEvent, type MouseEvent } from 'react'
import { CardDragContext, useRecordCard } from './record-card-context'

/**
 * The stretched link of a card (the «whole card is clickable» pattern without nesting): the title's own link or
 * button covers the card with its `::after`, so a click anywhere opens the record, while «⋯», a copy button or a
 * badge with a tooltip are siblings above it (`z-10` in the root), never inside it. The card shows the hover ring
 * and the focus ring for it (`has-data-[card-link]` in the root), so the control itself draws no outline.
 * In a sortable card the same control is the drag handle: Enter opens, Space and the arrows move.
 */
export function useCardLink(): {
  'data-card-link': ''
  'aria-current': true | undefined
  className: string
  onKeyDown?: (e: KeyboardEvent<HTMLElement>) => void
} {
  const { selected } = useRecordCard()
  const drag = useContext(CardDragContext)
  return {
    ...drag,
    'data-card-link': '',
    'aria-current': selected || undefined,
    className: 'after:absolute after:inset-0 focus-visible:outline-none',
    onKeyDown: drag?.onKeyDown
      ? (e) => {
          if (e.key !== 'Enter') drag.onKeyDown?.(e)
        }
      : undefined
  }
}

/** Controls and the link itself answer their own clicks. */
const OWN_CLICK = 'button, a[href], input, textarea, select, label, [tabindex]'

/**
 * A click on a value lifted above the stretched link for its `title` tooltip (record-card-model.ts) opens the record
 * all the same — no dead spots in a clickable card. Not after selecting its text, not from a portal (a dropdown
 * item is a React child of the card, but not inside it), not in a card without a link.
 */
export function forwardCardClick(e: MouseEvent<HTMLElement>): void {
  const target = e.target
  if (e.defaultPrevented || !(target instanceof Element) || !e.currentTarget.contains(target))
    return
  if (!target.closest('[title]') || target.closest(OWN_CLICK)) return
  if (!(window.getSelection()?.isCollapsed ?? true)) return
  e.currentTarget.querySelector<HTMLElement>('[data-card-link]')?.click()
}
