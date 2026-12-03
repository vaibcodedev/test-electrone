import type { ReactElement, ReactNode } from 'react'
import { RotateCcw, SearchX } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import { EmptyState } from '../empty-state'

/** Empty result of filters or search: one pattern on every list (docs/design-system.md → Пустые состояния). */
export function NoResults({
  icon,
  hint,
  onReset,
  className
}: {
  icon?: LucideIcon
  /** Built from the conditions that are really active. */
  hint?: ReactNode
  onReset: () => void
  className?: string
}): ReactElement {
  return (
    <EmptyState
      icon={icon ?? SearchX}
      title="Нічого не знайдено"
      hint={hint}
      cta={{ label: 'Скинути фільтри', icon: RotateCcw, onClick: onReset }}
      className={className}
    />
  )
}
