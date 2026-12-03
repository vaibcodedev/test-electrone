import type { ReactElement } from 'react'
import { ImageOff } from 'lucide-react'
import { cn } from '@/lib/utils'

/**
 * What stands in place of a stored picture whose file is gone (deleted from the data folder by hand, a broken
 * copy): the record stays, the frame says why it is empty instead of showing the browser's broken-image icon
 * with the alt text. `label` — the sentence under the icon (a tile has no room for it, a record does).
 */
export function MissingFile({
  label = true,
  className
}: {
  label?: boolean
  className?: string
}): ReactElement {
  return (
    <div
      role="img"
      aria-label="Файл не знайдено"
      title="Файл не знайдено"
      className={cn(
        'grid aspect-video min-h-24 place-content-center justify-items-center gap-2 bg-surface text-muted-foreground',
        className
      )}
    >
      <ImageOff aria-hidden className="size-6" />
      {label && <span className="text-caption">Файл не знайдено</span>}
    </div>
  )
}
