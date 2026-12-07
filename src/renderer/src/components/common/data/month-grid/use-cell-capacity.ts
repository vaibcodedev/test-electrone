import { useCallback, useState } from 'react'
import { CELL } from './month-grid-model'

/** Lines that fit a month cell of the current window size (all cells share one row height). */
export function useCellCapacity(rows: number): [(el: HTMLDivElement | null) => void, number] {
  const [height, setHeight] = useState(0)
  const ref = useCallback((el: HTMLDivElement | null) => {
    if (!el) return
    const ro = new ResizeObserver(([e]) => setHeight(e.contentRect.height))
    ro.observe(el)
    return () => ro.disconnect()
  }, [])
  // Rows never go below CELL.min: a lower grid scrolls (MonthGrid), so a cell is at least that tall.
  const cell = rows ? Math.max(CELL.min, (height - (rows - 1) * 6) / rows) : 0
  const room = cell - CELL.pad - CELL.header
  return [ref, Math.max(1, Math.floor((room + CELL.gap) / (CELL.line + CELL.gap)))]
}
