import { useEffect, useRef, type RefObject } from 'react'
import { useSearchParams } from 'react-router'
import type { DetailMode } from '@/components/common/record/detail-mode-model'

/**
 * «Додати пункти»: the add field exists only in edit mode, so switch first, then focus it. A list tile's
 * «Додати пункти» comes here as ?add=1 — straight to the add field, not a second click. The URL is the one-shot
 * flag: switched to editing during render (once the record is `ready`), dropped once the field is shown.
 */
export function useAddItems(
  mode: Pick<DetailMode, 'editing' | 'setEditing'>,
  ready: boolean
): { firstItem: RefObject<HTMLInputElement | null>; startAdding: () => void } {
  const firstItem = useRef<HTMLInputElement>(null)
  const focusFirstItem = (): void => {
    requestAnimationFrame(() => {
      firstItem.current?.focus()
      firstItem.current?.scrollIntoView({ block: 'center' })
    })
  }
  const startAdding = (): void => {
    mode.setEditing(true)
    focusFirstItem()
  }
  const [params, setParams] = useSearchParams()
  const addOnOpen = params.get('add') === '1'
  if (addOnOpen && ready && !mode.editing) mode.setEditing(true)
  useEffect(() => {
    if (!addOnOpen || !mode.editing) return
    setParams({}, { replace: true })
    focusFirstItem()
  }, [addOnOpen, mode.editing, setParams])
  return { firstItem, startAdding }
}
