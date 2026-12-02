import {
  useCallback,
  useEffect,
  useImperativeHandle,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type Ref,
  type RefObject
} from 'react'
import { Annotation, Compartment, EditorState, Transaction } from '@codemirror/state'
import { EditorView, placeholder as placeholderExtension } from '@codemirror/view'
import { useWikiLinkTargets } from '@/hooks/record/use-wiki-link-targets'
import { closeMenu, dismissMenu, openMenu, type MenuTrigger } from '@/lib/md-editor/menu'
import { setLinkTargets } from '@/lib/md-editor/link-chips'
import { filterSlashCommands } from '@/lib/md-editor/slash-commands'
import { diffText, lengthLimit, markdownEditorSetup, type MenuKey } from '@/lib/md-editor/setup'
import { useFieldControl, useFieldCount } from '@/hooks/form/use-field-control'
import type { MarkdownEditorHandle } from './markdown-editor-model'

/** A value set from outside (the record reverted, another window): not echoed back through onChange. */
const External = Annotation.define<boolean>()

/** Where a popover hangs: a rectangle measured on demand and the element whose scrolling moves it. */
type VirtualAnchor = RefObject<{
  getBoundingClientRect: () => DOMRect
  readonly contextElement: Element | undefined
}>

export interface MarkdownEditorOptions {
  id: string
  value: string
  onChange: (value: string) => void
  placeholder?: string
  maxLength?: number
  /** The id of the visible label. */
  labelledBy?: string
  /** The field's name when there is no visible label. */
  label?: string
  /** The text is wrong by itself (longer than `maxLength`): marked like a field with an error. */
  invalid?: boolean
  ref?: Ref<MarkdownEditorHandle>
}

/**
 * The CodeMirror view of a MarkdownEditor and everything around it: made once per mounted field, a new `value` from
 * outside applied as the smallest edit, the limit, placeholder and ARIA kept in step, and the «/» / «[[» menu state
 * (which menu, the keys it takes, the option a screen reader hears, where it hangs).
 */
export function useMarkdownEditor({
  id,
  value,
  onChange,
  placeholder,
  maxLength,
  labelledBy,
  label,
  invalid,
  ref
}: MarkdownEditorOptions): {
  host: RefObject<HTMLDivElement | null>
  icons: RefObject<HTMLDivElement | null>
  viewRef: RefObject<EditorView | null>
  menu: MenuTrigger | null
  shown: boolean
  hintId: string
  listKeys: RefObject<((key: MenuKey) => boolean) | null>
  onActive: (listId: string | undefined, optionId: string | undefined) => void
  anchor: VirtualAnchor
  close: () => void
  dismiss: () => void
} {
  const host = useRef<HTMLDivElement>(null)
  const icons = useRef<HTMLDivElement>(null)
  const viewRef = useRef<EditorView | null>(null)
  /** The text this editor last reported (or was given): a `value` equal to it changes nothing. */
  const emitted = useRef(value)
  const onChangeRef = useRef(onChange)
  useEffect(() => {
    onChangeRef.current = onChange
  })
  const [menu, setMenu] = useState<MenuTrigger | null>(null)
  const menuFrom = useRef(0)
  const listKeys = useRef<((key: MenuKey) => boolean) | null>(null)
  const shownRef = useRef(false)
  const [aria, setAria] = useState<{ list?: string; option?: string }>({})
  const config = useMemo(
    () => ({ attrs: new Compartment(), limit: new Compartment(), placeholder: new Compartment() }),
    []
  )
  const field = useFieldControl(id)
  useFieldCount(id, value.length, maxLength)

  useImperativeHandle(ref, () => ({ focus: () => viewRef.current?.focus() }), [])

  useLayoutEffect(() => {
    const view = new EditorView({
      parent: host.current!,
      state: EditorState.create({
        doc: emitted.current,
        extensions: [
          markdownEditorSetup({
            onMenuKey: (key) => {
              if (!shownRef.current) return false
              if (key === 'Escape') {
                view.dispatch({ effects: dismissMenu.of(null) })
                return true
              }
              return listKeys.current?.(key) ?? false
            },
            icons: (key) =>
              icons.current?.querySelector(`[data-icon-for="${key}"]`)?.cloneNode(true) ?? null
          }),
          config.attrs.of([]),
          config.limit.of([]),
          config.placeholder.of([]),
          EditorView.updateListener.of((u) => {
            if (u.docChanged && !u.transactions.some((tr) => tr.annotation(External))) {
              const text = u.state.doc.toString()
              emitted.current = text
              onChangeRef.current(text)
            }
            const next = openMenu(u.state)
            if (next !== openMenu(u.startState)) {
              if (next) menuFrom.current = next.from
              setMenu(next)
            }
          })
        ]
      })
    })
    viewRef.current = view
    return () => {
      viewRef.current = null
      view.destroy()
    }
  }, [config])

  // A new value from outside (revert, refetch, another window) — not the echo of what was just typed. Not in the
  // undo history: Ctrl+Z takes back the person's own edits, not the server's.
  useLayoutEffect(() => {
    const view = viewRef.current
    if (!view || value === emitted.current) return
    emitted.current = value
    const doc = view.state.doc.toString()
    if (doc === value) return
    view.dispatch({
      changes: diffText(doc, value),
      annotations: [External.of(true), Transaction.addToHistory.of(false)]
    })
  }, [value])

  useLayoutEffect(() => {
    viewRef.current?.dispatch({
      effects: config.limit.reconfigure(maxLength ? lengthLimit(maxLength) : [])
    })
  }, [config, maxLength])

  useLayoutEffect(() => {
    viewRef.current?.dispatch({
      effects: config.placeholder.reconfigure(placeholder ? placeholderExtension(placeholder) : [])
    })
  }, [config, placeholder])

  const hintId = `${id}-hint`
  const describedByAll = [field.describedBy, hintId].filter(Boolean).join(' ')
  // A «/» query no block matches is no menu: the keys go to the text again.
  const shown = !!menu && (menu.kind === 'wiki' || filterSlashCommands(menu.query).length > 0)
  useLayoutEffect(() => {
    shownRef.current = shown
  })
  const list = shown ? aria.list : undefined
  const option = shown ? aria.option : undefined
  useLayoutEffect(() => {
    const attrs: Record<string, string> = { id }
    if (labelledBy) attrs['aria-labelledby'] = labelledBy
    else attrs['aria-label'] = label || placeholder || 'Текст'
    attrs['aria-describedby'] = describedByAll
    if (field.invalid || invalid) attrs['aria-invalid'] = 'true'
    if (placeholder) attrs['aria-placeholder'] = placeholder
    if (list) attrs['aria-controls'] = list
    if (option) attrs['aria-activedescendant'] = option
    viewRef.current?.dispatch({
      effects: config.attrs.reconfigure(EditorView.contentAttributes.of(attrs))
    })
  }, [
    config,
    id,
    labelledBy,
    label,
    placeholder,
    describedByAll,
    field.invalid,
    invalid,
    list,
    option
  ])

  // Current titles of the linked records for the chips: one request per text, like rendered Markdown.
  const targets = useWikiLinkTargets(value)
  useLayoutEffect(() => {
    viewRef.current?.dispatch({ effects: setLinkTargets.of(targets) })
  }, [targets])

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
    host,
    icons,
    viewRef,
    menu,
    shown,
    hintId,
    listKeys,
    onActive,
    anchor,
    close: (): void => viewRef.current?.dispatch({ effects: closeMenu.of(null) }),
    dismiss: (): void => viewRef.current?.dispatch({ effects: dismissMenu.of(null) })
  }
}
