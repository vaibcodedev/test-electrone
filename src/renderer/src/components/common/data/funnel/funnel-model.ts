import type { ComponentProps, ReactNode } from 'react'

export interface FunnelStep {
  label: string
  value: number
}

export interface FunnelColumn<R> {
  header: ReactNode
  cell: (row: R) => ReactNode
}

/**
 * A table row that opens something: focusable, Enter / Space like a click. Not role="button" (clickableProps):
 * the row must stay a row, or the table loses its cells for screen readers.
 */
export const rowProps = (open: () => void): ComponentProps<'tr'> => ({
  tabIndex: 0,
  className: 'cursor-pointer',
  onClick: open,
  onKeyDown: (e) => {
    if (e.target !== e.currentTarget || (e.key !== 'Enter' && e.key !== ' ')) return
    e.preventDefault()
    open()
  }
})
