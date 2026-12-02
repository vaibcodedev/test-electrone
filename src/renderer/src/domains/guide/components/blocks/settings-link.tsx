import type { ReactElement, ReactNode } from 'react'
import { useNavigate } from 'react-router'
import { Button } from '@/components/ui/button'

/** «Налаштування → Бекап» in the text is a real link to that section (/settings#backup). */
export function SettingsLink({
  section,
  children
}: {
  section: string
  children: ReactNode
}): ReactElement {
  const navigate = useNavigate()
  return (
    <Button variant="link" onClick={() => navigate(`/settings#${section}`)}>
      {children}
    </Button>
  )
}
