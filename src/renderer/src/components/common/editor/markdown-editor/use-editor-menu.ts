import { useCallback, useLayoutEffect, useRef, useState, type RefObject } from 'react'
import type { EditorView } from '@codemirror/view'
import type { MenuTrigger } from '@/lib/md-editor/menu'
import { filterSlashCommands } from '@/lib/md-editor/slash-commands'
import type { MenuKey } from '@/lib/md-editor/setup'

/** Where a popover hangs: a rectangle measured on demand and the element whose scrolling moves it. */
export type VirtualAnchor = RefObject<{
  getBoundingClientRect: () => DOMRect
  readonly contextElement: Element | undefined
}>

/**
 * The «/» / «[[» menu of a Markdown editor: which menu is open (the editor reports it with `onMenuChange`), whether it
 * shows, the keys its list takes, the option a screen reader hears and where it hangs.
 */
export function useEditorMenu(viewRef: RefObject<EditorView | null>): {
  menu: MenuTrigger | null
  /** A «/» query no block matches is no menu: the keys go to the text again. */
  shown: boolean
  /** `shown` for the editor's key handler, which is made once. */
  shownRef: RefObject<boolean>
  /** The list's own ↑ ↓ Enter handler (useMenuKeys). */
  listKeys: RefObject<((key: MenuKey) => boolean) | null>
  onMenuChange: (next: MenuTrigger | null) => void
  onActive: (listId: string | undefined, optionId: string | undefined) => void
  /** The list and its highlighted option while the menu shows, for aria-controls / aria-activedescendant. */
  list: string | undefined
  option: string | undefined
  anchor: VirtualAnchor
} {
  const [menu, setMenu] = useState<MenuTrigger | null>(null)
  const menuFrom = useRef(0)
  const listKeys = useRef<((key: MenuKey) => boolean) | null>(null)
  const shownRef = useRef(false)
  const [aria, setAria] = useState<{ list?: string; option?: string }>({})

  const onMenuChange = useCallback((next: MenuTrigger | null) => {
    if (next) menuFrom.current = next.from
    setMenu(next)
  }, [])

  const shown = !!menu && (menu.kind === 'wiki' || filterSlashCommands(menu.query).length > 0)
  useLayoutEffect(() => {
    shownRef.current = shown
  })

  const onActive = useCallback((listId: string | undefined, optionId: string | undefined) => {
    setAria((prev) =>
      prev.list === listId && prev.option === optionId ? prev : { list: listId, option: optionId }
    )
  }, [])

  // The menu hangs under the `/` or `[[` it was opened from, and follows it when the text scrolls or wraps.
  const [anchor] = useState(() => {
    let last = new DOMRect()
    return {
      current: {
        getBoundingClientRect: (): DOMRect => {
          const view = viewRef.current
          if (!view) return last
          try {
            const at = view.coordsAtPos(Math.min(menuFrom.current, view.state.doc.length), 1)
            if (at) last = new DOMRect(at.left, at.top, 0, at.bottom - at.top)
          } catch {
            // Measured during an editor update: the previous place is a frame old at most.
          }
          return last
        },
        // floating-ui listens to the scrolling and resizing of this element's ancestors.
        get contextElement(): Element | undefined {
          return viewRef.current?.contentDOM
        }
      }
    }
  })

  return {
    menu,
    shown,
    shownRef,
    listKeys,
    onMenuChange,
    onActive,
    list: shown ? aria.list : undefined,
    option: shown ? aria.option : undefined,
    anchor
  }
}
