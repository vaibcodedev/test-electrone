import { type ReactElement } from 'react'
import { ArrowRight } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { UPCOMING_LIMIT } from '../../../model/constants'

export function CutNote({
  where,
  label,
  onClick
}: {
  where: string
  label: string
  onClick: () => void
}): ReactElement {
  return (
    <div className="flex items-center gap-3">
      <p className="text-caption text-muted-foreground">
        Показано перші {UPCOMING_LIMIT} — решта {where}.
      </p>
      {/* soft: the page background is card, where subtle doesn't read as a button. */}
      <Button variant="soft" size="xs" onClick={onClick}>
        {label} <ArrowRight />
      </Button>
    </div>
  )
}
