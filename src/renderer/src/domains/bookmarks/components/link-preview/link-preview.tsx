import { useState, type ReactElement } from 'react'
import type { Bookmark } from '@shared/domain/bookmarks'
import { cn } from '@/lib/utils'
import { thumbUrl } from '@/lib/platform/files'
import { hostColor } from '../../model/site'
import { SiteIcon } from '../site-icon'

/**
 * The tile's picture: the site's preview image (og:image, stored in Vault, a tile-sized copy) or — no picture, or it
 * failed to load — a calm tint of the site's colour with its icon. Always the og:image ratio, so a row of tiles
 * lines up. Decorative: the title and host say what it is.
 */
export function LinkPreview({
  bookmark: b,
  className
}: {
  bookmark: Pick<Bookmark, 'url' | 'title' | 'faviconPath' | 'imagePath'>
  className?: string
}): ReactElement {
  const [failed, setFailed] = useState<string | null>(null)
  const image = b.imagePath && failed !== b.imagePath ? b.imagePath : null
  return (
    <div
      aria-hidden
      data-slot="link-preview"
      data-image={image ? '' : undefined}
      className={cn('grid aspect-[1.91/1] w-full place-items-center overflow-hidden', className)}
      style={
        image
          ? undefined
          : { background: `color-mix(in oklab, ${hostColor(b.url)} 32%, var(--card))` }
      }
    >
      {image ? (
        <img
          src={thumbUrl(image)}
          alt=""
          loading="lazy"
          decoding="async"
          draggable={false}
          onError={() => setFailed(image)}
          className="size-full object-cover"
        />
      ) : (
        <SiteIcon bookmark={b} size="lg" />
      )}
    </div>
  )
}
