import { memo, type ReactElement } from 'react'
import type { RowRender } from './virtual-list-model'

interface VirtualRowProps<T> {
  item: T
  active: boolean
  render: RowRender<T>
}

/**
 * One record of VirtualList / VirtualGrid, drawn by the page's `render`. Memo: opening another record, a scroll, a
 * re-measure re-render the list, and every visible card used to draw again with it (100–300 ms on opening a record).
 * Now only the rows whose record, `active` or `render` changed do.
 */
function VirtualRowOf<T>({ item, active, render }: VirtualRowProps<T>): ReactElement {
  return <>{render(item, active)}</>
}

export const VirtualRow = memo(VirtualRowOf) as <T>(props: VirtualRowProps<T>) => ReactElement
