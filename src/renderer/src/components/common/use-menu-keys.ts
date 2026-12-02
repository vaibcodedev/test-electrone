import { useEffect, useLayoutEffect, useState, type RefObject } from 'react'
import type { MenuListProps } from './markdown-menus-model'

/** ↑ ↓ Enter / Tab over a list of keys; the highlight follows the list (the first row when it changed under it). */
export function useMenuKeys<T>(
  items: T[],
  keyOf: (item: T) => string,
  pick: (item: T) => void,
  { keysRef }: Pick<MenuListProps, 'keysRef'>,
  /** Enter with nothing to pick (the list is still loading): close, and the key types a new line. */
  onEmptyEnter?: () => void
): [string, (key: string) => void] {
  const [picked, setPicked] = useState('')
  const active = items.some((i) => keyOf(i) === picked) ? picked : items[0] ? keyOf(items[0]) : ''
  useEffect(() => {
    keysRef.current = (key) => {
      const index = items.findIndex((i) => keyOf(i) === active)
      if ((key === 'ArrowDown' || key === 'ArrowUp') && items.length) {
        const step = key === 'ArrowDown' ? 1 : -1
        setPicked(keyOf(items[(index + step + items.length) % items.length]))
        return true
      }
      if (key === 'Enter' || key === 'Tab') {
        if (index >= 0) {
          pick(items[index])
          return true
        }
        onEmptyEnter?.()
      }
      return false
    }
  })
  return [active, setPicked]
}

/** Reports the listbox and its highlighted option to the editor, and keeps the option in view. */
export function useActiveOption(
  list: RefObject<HTMLDivElement | null>,
  selector: string | null,
  onActive: MenuListProps['onActive']
): void {
  // A layout cleanup: when «/» turns into «[[» the old list must let go before the new one reports itself.
  useLayoutEffect(() => {
    const box = list.current
    const option = selector ? box?.querySelector<HTMLElement>(selector) : null
    option?.scrollIntoView({ block: 'nearest' })
    onActive(box?.id, option?.id)
    return () => onActive(undefined, undefined)
  }, [list, selector, onActive])
}
