import type { ReactElement } from 'react'
import { Maximize2, Minimize2 } from 'lucide-react'
import { IconAction } from '@/components/common/actions/icon-action'

/**
 * «На всю сторінку» in the header of a record beside the list: the record covers the page (MasterDetail) and its
 * text keeps a reading width; pressed again — or Esc — it goes back beside the list.
 */
export function ExpandButton({
  expanded,
  onToggle
}: {
  expanded: boolean
  onToggle: () => void
}): ReactElement {
  return (
    <IconAction
      size="icon-sm"
      label={expanded ? 'Повернути поруч зі списком' : 'На всю сторінку'}
      shortcut={expanded ? 'Esc' : undefined}
      aria-pressed={expanded}
      // Esc shrinks the record back first (the global layer clicks the first [data-close-detail]); ✕ then closes it.
      data-close-detail={expanded || undefined}
      onClick={onToggle}
    >
      {expanded ? <Minimize2 /> : <Maximize2 />}
    </IconAction>
  )
}
