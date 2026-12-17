import type { ReactElement } from 'react'
import { Navigate, useLocation } from 'react-router'

/** An old path goes on to the new one with the same query (`?open=<id>`), replacing the old entry in the history. */
export function Moved({ to }: { to: string }): ReactElement {
  const { search, hash } = useLocation()
  return <Navigate to={{ pathname: to, search, hash }} replace />
}
