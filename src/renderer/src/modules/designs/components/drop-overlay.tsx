import type { ReactElement } from 'react'
import { ImagePlus } from 'lucide-react'
import { Badge } from '@/components/ui/badge'

export function DropOverlay({
  show,
  label = 'Відпустіть, щоб додати картинки'
}: {
  show: boolean
  label?: string
}): ReactElement | null {
  if (!show) return null
  return (
    <div className="pointer-events-none absolute inset-3 z-30 grid place-items-center rounded-3xl border-2 border-dashed border-ring bg-lime-soft/80 backdrop-blur-sm">
      <Badge variant="ink" className="h-10 gap-2 px-5 text-lead [&>svg]:size-4">
        <ImagePlus className="text-ink-accent" /> {label}
      </Badge>
    </div>
  )
}
