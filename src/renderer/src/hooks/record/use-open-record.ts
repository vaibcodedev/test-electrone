import { useEffect } from 'react'

/** A record open on screen: an entity, or a local project (no registry entity). */
export interface OpenRecord {
  type: string
  id: string
}

/** Open records, the newest on top: a card sheet over its board, a project page under a sheet opened from it. */
const stack: OpenRecord[] = []

/**
 * Marks a record as open while the component is mounted (useRecordMode does it for every record pane, sheet and
 * page; a local project's sheet — by hand). The window-wide keys (Ctrl+Shift+T) act on the newest one.
 */
export function usePublishOpenRecord(type: string | undefined, id: string): void {
  useEffect(() => {
    if (!type) return
    const entry: OpenRecord = { type, id }
    stack.push(entry)
    return () => {
      const at = stack.lastIndexOf(entry)
      if (at >= 0) stack.splice(at, 1)
    }
  }, [type, id])
}

/** The newest open record that `accepts` (a type the timer runs on), or null. */
export function openRecord(accepts: (r: OpenRecord) => boolean): OpenRecord | null {
  for (let i = stack.length - 1; i >= 0; i--) if (accepts(stack[i])) return stack[i]
  return null
}
