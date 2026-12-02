import type { ReactElement, ReactNode } from 'react'

export function P({ children }: { children: ReactNode }): ReactElement {
  return <p className="max-w-[68ch] text-lead leading-relaxed text-foreground/85">{children}</p>
}
