import { type ReactElement } from 'react'

export const MissingRecord = ({ children }: { children: string }): ReactElement => (
  <span className="text-body text-muted-foreground">{children}</span>
)
