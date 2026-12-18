import { createContext, useContext } from 'react'

/**
 * Inside a page's toolbar row (FilterBar): its controls — chips, «Обране», «Мітка», a ValueFilter, a Segmented, the
 * search — take the default height (h-9), the height of the quick-add field they stand beside. Outside the row (a
 * dialog's search, the phone app) they keep their own size.
 */
export const FilterRowContext = createContext(false)

/** Whether this control stands in a page's toolbar row (FilterBar). */
export function useInFilterRow(): boolean {
  return useContext(FilterRowContext)
}

/** The size of a chip or a button in the row: the default height there, `sm` elsewhere (unless the caller says). */
export function useFilterControlSize<S extends string = never>(size?: S): S | 'default' | 'sm' {
  const inRow = useInFilterRow()
  return size ?? (inRow ? 'default' : 'sm')
}
