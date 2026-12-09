import type { ReactElement } from 'react'
import type { Bookmark } from '@shared/domain/bookmarks'
import { cn } from '@/lib/utils'
import { fileUrl } from '@/lib/platform/files'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { brandIconFor } from '../../model/brand-icon'
import { hostColor, siteInitial } from '../../model/site'

const SIZE = {
  sm: 'size-5 rounded-md text-meta',
  md: 'size-10 rounded-xl text-body',
  lg: 'size-14 rounded-2xl text-lead'
} as const

/**
 * The site's icon, in this order: the favicon stored in Vault (never loaded from the site) → the built-in mark of a
 * popular service (`brandIconFor`: Simple Icons shipped with the app, no request) on the service's colour → the host's
 * first letter on the host's colour from the shared palette. Decorative: the host is always written next to it.
 */
export function SiteIcon({
  bookmark: b,
  size = 'md',
  className
}: {
  bookmark: Pick<Bookmark, 'url' | 'title' | 'faviconPath'>
  size?: keyof typeof SIZE
  className?: string
}): ReactElement {
  const brand = brandIconFor(b.url)
  return (
    // A light tile only behind a real icon (a transparent PNG): sites draw their icons for a light page, and a black
    // mark (GitHub) vanished on the dark card. Under the letter the tile showed as a fringe on the rounded edge.
    <Avatar
      aria-hidden
      className={cn(
        SIZE[size],
        b.faviconPath && 'bg-white inset-ring-1 inset-ring-black/10',
        className
      )}
    >
      {b.faviconPath && (
        <AvatarImage src={fileUrl(b.faviconPath)} alt="" className="object-contain p-[12%]" />
      )}
      {brand ? (
        // The brand colour with a white or black glyph (≥ 4.5:1, `brandInk`); the ring keeps a near-white or
        // near-black brand tile (X, GitHub, Snapchat) visible on the card in either theme.
        <AvatarFallback
          data-brand-icon={brand.title}
          delayMs={b.faviconPath ? 300 : 0}
          className="rounded-[inherit] p-[22%] inset-ring-1 inset-ring-foreground/10"
          style={{ background: brand.background }}
        >
          <svg viewBox="0 0 24 24" fill={brand.ink} focusable="false" className="size-full">
            <path d={brand.path} />
          </svg>
        </AvatarFallback>
      ) : (
        // Dark ink on every palette colour (≥ 6:1), the same in both themes: the colours don't change with them.
        <AvatarFallback
          delayMs={b.faviconPath ? 300 : 0}
          className="rounded-[inherit] font-semibold text-lime-foreground"
          style={{ background: hostColor(b.url) }}
        >
          {siteInitial(b.url, b.title)}
        </AvatarFallback>
      )}
    </Avatar>
  )
}
