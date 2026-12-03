import type { ReactElement, ReactNode } from 'react'

/** Empty list inside a card: one sentence on how it fills up (docs/design-system.md → Пустые состояния). */
export function CardEmptyText({ children }: { children: ReactNode }): ReactElement {
  return <p className="text-body leading-relaxed text-muted-foreground">{children}</p>
}
