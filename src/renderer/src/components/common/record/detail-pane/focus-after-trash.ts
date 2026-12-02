const FOCUSABLE = 'button:not([disabled]), a[href], input:not([disabled]), [tabindex="0"]'

/**
 * Where focus goes once the pane of a trashed record is gone: the next row of the list (the previous one at the
 * end), else the page heading. Taken before the delete, while the open row is still marked active.
 */
export function focusAfterTrash(): () => void {
  const row = document
    .querySelector('[data-index] [data-active]')
    ?.closest<HTMLElement>('[data-index]')
  const near = [row?.nextElementSibling, row?.previousElementSibling]
    .map((r) => r?.querySelector<HTMLElement>(FOCUSABLE))
    .find(Boolean)
  return () => {
    // Only when focus fell with the pane: a click elsewhere in the meantime wins.
    const lost = !document.activeElement || document.activeElement === document.body
    if (!lost) return
    if (near?.isConnected) return near.focus()
    const heading = document.querySelector<HTMLElement>('[data-slot="page-header"] h1')
    // focusVisible false: no ring on a heading the user didn't tab to (it is tabIndex -1 already).
    heading?.focus({ focusVisible: false } as FocusOptions)
  }
}
