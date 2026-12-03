import { type ReactElement } from 'react'
import { Button } from '@/components/ui/button'

/** Suggestions from history: offered, applied only by the click. */
export function Suggest({
  text,
  action,
  onClick
}: {
  text: string
  action: string
  onClick: () => void
}): ReactElement {
  return (
    <span className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1">
      <span>{text}</span>
      <Button variant="outline" size="xs" onClick={onClick}>
        {action}
      </Button>
    </span>
  )
}
