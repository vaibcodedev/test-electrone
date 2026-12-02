import type { Priority } from '@shared/domain/boards'

export const PRIORITY_DOT: Record<Priority, string> = {
  none: 'bg-transparent ring-1 ring-inset ring-border',
  low: 'bg-ink-muted',
  medium: 'bg-info-fill',
  high: 'bg-warn-fill',
  urgent: 'bg-destructive'
}
