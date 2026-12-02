import { type ReactElement } from 'react'
import { ArrowLeft } from 'lucide-react'
import { Button } from '@/components/ui/button'

export function BackToBank({ onClick }: { onClick: () => void }): ReactElement {
  return (
    <Button variant="soft" className="mt-3" onClick={onClick}>
      <ArrowLeft /> До списку питань
    </Button>
  )
}
