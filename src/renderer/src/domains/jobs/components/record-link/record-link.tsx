import { type ReactElement } from 'react'
import { Button } from '@/components/ui/button'

/**
 * View mode value of a linked record: a link (docs/design-system.md → Кнопки) that opens it. The wrapper takes
 * the Field's `*:w-full`, so the button stays as wide as its text (no focus ring or click area across the
 * row); a long name ends with «…» inside its own span — truncate on the inline-flex button cut it mid-word.
 */
export function RecordLink({
  label,
  onClick
}: {
  label: string
  onClick: () => void
}): ReactElement {
  return (
    <div className="flex min-w-0">
      <Button
        variant="link"
        title={label}
        // lift-cap: a value under its label starts at its capitals (docs/design-system.md §8).
        className="lift-cap min-w-0 max-w-full justify-start text-body"
        onClick={onClick}
      >
        <span className="truncate">{label}</span>
      </Button>
    </div>
  )
}
