import {
  useEffect,
  useImperativeHandle,
  useLayoutEffect,
  useMemo,
  useRef,
  type Ref,
  type RefObject
} from 'react'
import { Annotation, Compartment, EditorState, Transaction } from '@codemirror/state'
import { EditorView, placeholder as placeholderExtension } from '@codemirror/view'
import { useWikiLinkTargets } from '@/hooks/record/use-wiki-link-targets'
import { closeMenu, dismissMenu, openMenu, type MenuTrigger } from '@/lib/md-editor/menu'
import { setLinkTargets } from '@/lib/md-editor/link-chips'
import { diffText, lengthLimit, markdownEditorSetup, type MenuKey } from '@/lib/md-editor/setup'
import { useFieldControl, useFieldCount } from '@/hooks/form/use-field-control'
import type { MarkdownEditorHandle } from './markdown-editor-model'
import { useEditorMenu, type VirtualAnchor } from './use-editor-menu'
import { useEditorAria } from './use-editor-aria'

/** A value set from outside (the record reverted, another window): not echoed back through onChange. */
const External = Annotation.define<boolean>()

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
 * outside applied as the smallest edit, the limit and placeholder kept in step; the ARIA (useEditorAria) and the
 * «/» / «[[» menu (useEditorMenu) in their own hooks.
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
  const { menu, shown, shownRef, listKeys, onMenuChange, onActive, list, option, anchor } =
    useEditorMenu(viewRef)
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
            if (next !== openMenu(u.startState)) onMenuChange(next)
          })
        ]
      })
    })
    viewRef.current = view
    return () => {
      viewRef.current = null
      view.destroy()
    }
  }, [config, listKeys, shownRef, onMenuChange])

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
  useEditorAria(viewRef, config.attrs, {
    id,
    labelledBy,
    label,
    placeholder,
    describedBy: [field.describedBy, hintId].filter(Boolean).join(' '),
    invalid: field.invalid || !!invalid,
    list,
    option
  })

  // Current titles of the linked records for the chips: one request per text, like rendered Markdown.
  const targets = useWikiLinkTargets(value)
  useLayoutEffect(() => {
    viewRef.current?.dispatch({ effects: setLinkTargets.of(targets) })
  }, [targets])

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
