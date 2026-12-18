import { useEffect, useRef, type RefObject } from 'react'
import { useSearchParams } from 'react-router'
import { focusIfAble } from '@/lib/ui/focus'

/**
 * A template just created from its title (QuickCreate) or a list tile's «Додати пункти» comes as ?add=1: the caret
 * goes straight to the add field of the empty checklist. The URL is the one-shot flag, dropped once the field is shown.
 */
export function useAddItems(ready: boolean): { firstItem: RefObject<HTMLInputElement | null> } {
  const firstItem = useRef<HTMLInputElement>(null)
  const [params, setParams] = useSearchParams()
  const addOnOpen = params.get('add') === '1'
  useEffect(() => {
    if (!addOnOpen || !ready) return
    setParams({}, { replace: true })
    const field = firstItem.current
    if (focusIfAble(field)) field?.scrollIntoView({ block: 'center' })
  }, [addOnOpen, ready, setParams])
  return { firstItem }
}
