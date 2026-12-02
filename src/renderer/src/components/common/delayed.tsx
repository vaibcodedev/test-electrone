import { useEffect, useState, type ReactElement, type ReactNode } from 'react'

/** Shows children only after `delay` ms (no one-frame flash). */
export function Delayed({
  delay,
  children
}: {
  delay: number
  children: ReactNode
}): ReactElement | null {
  const [visible, setVisible] = useState(delay === 0)
  useEffect(() => {
    if (delay === 0) return
    const t = setTimeout(() => setVisible(true), delay)
    return () => clearTimeout(t)
  }, [delay])
  return visible ? <>{children}</> : null
}
