import { useState, type ReactElement } from 'react'
import { Image as ImageIcon } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { hostOf } from '@/lib/format/untrusted-url'

/**
 * Images from the internet don't load by themselves (they would reveal your IP and work as tracking pixels,
 * e.g. in text captured by the Chrome extension): a quiet placeholder loads the image on click.
 */
export function ExternalImage({ src, alt }: { src?: string; alt?: string }): ReactElement | null {
  const [shown, setShown] = useState(false)
  const external = !!src && /^https?:/i.test(src)
  if (!src) return null
  if (!external || shown) return <img src={src} alt={alt ?? ''} className="max-w-full rounded-xl" />
  return (
    <Button
      variant="subtle"
      size="sm"
      className="my-1 max-w-full"
      onClick={() => setShown(true)}
      title={src}
    >
      <ImageIcon />
      <span className="truncate">
        Показати зображення{alt ? ` «${alt}»` : ''} з {hostOf(src)}
      </span>
    </Button>
  )
}
