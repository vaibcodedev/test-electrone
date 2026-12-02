import type { ReactElement, ReactNode } from 'react'

export function Where({ children }: { children: ReactNode }): ReactElement {
  return <p className="text-caption text-muted-foreground">Де: {children}</p>
}
