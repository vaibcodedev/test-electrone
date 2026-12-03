import { type ReactElement } from 'react'
import { Choice } from '@/components/common/form/choice'
import { NO_PLATFORM } from '../../../model/labels'
import { usePlatforms } from '../../../hooks/use-platforms'

/** Platform of a client or contract, or «Без платформи». */
export function PlatformSelect({
  id,
  'aria-label': ariaLabel,
  value,
  onChange
}: {
  id?: string
  /** Where the visible label is a SectionLabel, not a Field tied by `id`. */
  'aria-label'?: string
  value: string | null | undefined
  onChange: (platformId: string | null) => void
}): ReactElement {
  const platforms = usePlatforms()
  return (
    <Choice
      id={id}
      aria-label={ariaLabel}
      value={value ?? null}
      none={NO_PLATFORM}
      onChange={onChange}
      options={platforms.map((p) => ({ value: p.id, label: p.name }))}
    />
  )
}
