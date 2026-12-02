import type { ReactElement, ReactNode } from 'react'

export function Sub({ children }: { children: ReactNode }): ReactElement {
  return <h3 className="text-body font-semibold">{children}</h3>
}
