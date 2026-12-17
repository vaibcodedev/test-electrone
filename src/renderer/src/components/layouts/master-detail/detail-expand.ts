import { createContext } from 'react'

/**
 * «На всю сторінку» of the record beside the list: MasterDetail lets the pane cover the page (as on a narrow one) for
 * as long as this record stays open. null — the pane isn't beside a list, or already covers the page (narrow window).
 */
export interface DetailExpand {
  expanded: boolean
  toggle: () => void
}

export const DetailExpandContext = createContext<DetailExpand | null>(null)
