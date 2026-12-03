import type { ReactElement } from 'react'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'

/**
 * Says why a button is inactive. A disabled button gets no pointer events, so the focusable wrapper
 * carries the tooltip; with `reason` empty the button is rendered as is — or, for an icon button, with `label`
 * as its tooltip (every icon button shows its name, docs/design-system.md §5).
 */
export function DisabledHint({
  reason,
  label,
  children
}: {
  reason?: string
  /** The icon button's name, shown while it is enabled. */
  label?: string
  children: ReactElement
}): ReactElement {
  if (!reason) {
    if (!label) return children
    return (
      <Tooltip>
        <TooltipTrigger asChild>{children}</TooltipTrigger>
        <TooltipContent>{label}</TooltipContent>
      </Tooltip>
    )
  }
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <span tabIndex={0} className="inline-flex rounded-full">
          {children}
        </span>
      </TooltipTrigger>
      <TooltipContent>{reason}</TooltipContent>
    </Tooltip>
  )
}
