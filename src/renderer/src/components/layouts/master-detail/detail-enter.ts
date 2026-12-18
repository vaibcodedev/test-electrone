import { createContext } from 'react'

/**
 * Whether the record pane comes in with its entry motion (`animate-pane`): true when it opens from nothing, false when
 * it takes the place of another record (A → B) — the content changes in place, the pane doesn't fade out and slide
 * in again on every click in the list. Outside MasterDetail (a sheet, a page) — true.
 */
export const DetailEnterContext = createContext(true)
