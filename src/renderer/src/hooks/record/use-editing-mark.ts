import { useLayoutEffect } from 'react'

/** How many explicit records are being edited now (a pane and a sheet may both be). */
let editing = 0

/**
 * Marks `<body data-record-editing>` while an explicit record (`saveModel: 'explicit'`) is in edit mode, so the page
 * header's lime button steps back (globals.css → «One accent while editing»). An attribute, not
 * `body:has([data-detail-mode=edit])`: that :has() made every DOM change anywhere (a code editor typing, a record
 * mounting) restyle hundreds of elements — opening a record froze the window for a few hundred ms.
 */
export function useEditingMark(active: boolean): void {
  useLayoutEffect(() => {
    if (!active) return
    editing++
    document.body.setAttribute('data-record-editing', '')
    return () => {
      editing--
      if (!editing) document.body.removeAttribute('data-record-editing')
    }
  }, [active])
}
