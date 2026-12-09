import type { ReactElement } from 'react'
import type { Bookmark } from '@shared/domain/bookmarks'
import { cn } from '@/lib/utils'
import { fileUrl } from '@/lib/platform/files'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { hostColor, siteInitial } from '../../model/site'

const SIZE = {
  sm: 'size-5 rounded-md text-meta',
  md: 'size-10 rounded-xl text-body',
  lg: 'size-14 rounded-2xl text-lead'
} as const

/**
 * The site's favicon, stored in Vault (never loaded from the site), or the host's first letter on the host's colour
 * from the shared palette. Decorative: the host is always written next to it.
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
      {/* Dark ink on every palette colour (≥ 6:1), the same in both themes: the colours don't change with them. */}
      <AvatarFallback
        delayMs={b.faviconPath ? 300 : 0}
        className="rounded-[inherit] font-semibold text-lime-foreground"
        style={{ background: hostColor(b.url) }}
      >
        {siteInitial(b.url, b.title)}
      </AvatarFallback>
    </Avatar>
  )
}
