import { useLayoutEffect, type RefObject } from 'react'
import type { Compartment } from '@codemirror/state'
import { EditorView } from '@codemirror/view'

/**
 * The editable area's id and ARIA kept in step with the field: its name (the visible label or its own), the hint and
 * error it points at, invalid, the placeholder, and the open menu's list and highlighted option.
 */
export function useEditorAria(
  viewRef: RefObject<EditorView | null>,
  attrs: Compartment,
  {
    id,
    labelledBy,
    label,
    placeholder,
    describedBy,
    invalid,
    list,
    option
  }: {
    id: string
    labelledBy?: string
    label?: string
    placeholder?: string
    describedBy: string
    invalid: boolean
    list: string | undefined
    option: string | undefined
  }
): void {
  useLayoutEffect(() => {
    const a: Record<string, string> = { id }
    if (labelledBy) a['aria-labelledby'] = labelledBy
    else a['aria-label'] = label || placeholder || 'Текст'
    a['aria-describedby'] = describedBy
    if (invalid) a['aria-invalid'] = 'true'
    if (placeholder) a['aria-placeholder'] = placeholder
    if (list) a['aria-controls'] = list
    if (option) a['aria-activedescendant'] = option
    viewRef.current?.dispatch({ effects: attrs.reconfigure(EditorView.contentAttributes.of(a)) })
  }, [viewRef, attrs, id, labelledBy, label, placeholder, describedBy, invalid, list, option])
}
