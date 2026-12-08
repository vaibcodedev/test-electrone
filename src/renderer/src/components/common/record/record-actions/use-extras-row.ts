import { useLayoutEffect, useRef, useState, type RefObject } from 'react'
import { flushSync } from 'react-dom'

/** The flex gap of the header row (gap-2). */
const GAP_PX = 8

type Box = RefObject<HTMLDivElement | null>

/**
 * Whether the module's actions go to a second row of their own: when the header's one row can't hold them at their
 * natural width beside the lead (back, pin, favourite) and the end (trash, «Редагувати» / «Скасувати»·«Зберегти», ✕).
 * A fixed breakpoint either squeezed the actions into a column of their own (two buttons stacked in a sheet just
 * over it) or moved them down with room to spare. Every part is measured at its natural width in both layouts (the
 * lead and the end never grow, the actions sit in a `w-max` box), so the answer never flips the layout back and forth.
 * The observer's first report comes after layout and before the first paint, and flushSync applies it in that frame.
 * Returns the answer and the refs for the row, the lead, the actions' box and the end.
 */
export function useExtrasRow(enabled: boolean): [boolean, Box, Box, Box, Box] {
  const row = useRef<HTMLDivElement>(null)
  const lead = useRef<HTMLDivElement>(null)
  const extras = useRef<HTMLDivElement>(null)
  const end = useRef<HTMLDivElement>(null)
  const [below, setBelow] = useState(false)
  useLayoutEffect(() => {
    const width = (el: HTMLElement | null): number => el?.getBoundingClientRect().width ?? 0
    const measure = (): boolean => {
      // No actions at all (a fragment that renders nothing): nothing to move.
      if (!enabled || !row.current || !width(extras.current)) return false
      const need = width(lead.current) + width(extras.current) + width(end.current) + 3 * GAP_PX
      return need > row.current.clientWidth + 0.5
    }
    const observer = new ResizeObserver(() => {
      const next = measure()
      flushSync(() => setBelow(next))
    })
    for (const el of [row.current, lead.current, extras.current, end.current])
      if (el) observer.observe(el)
    return () => observer.disconnect()
  }, [enabled])
  return [below, row, lead, extras, end]
}
