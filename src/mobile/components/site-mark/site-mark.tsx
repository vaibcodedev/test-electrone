import type { ReactElement } from 'react'
import { hostColor, siteInitial } from '@/domains/bookmarks/model/site'
import { cn } from '@/lib/utils'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'

const SIZE = {
  sm: 'size-6 rounded-md text-meta',
  md: 'size-10 rounded-xl text-body'
} as const

/**
 * A bookmark's site, as Vault draws a site without a stored icon: the host's first letter on the host's colour from
 * the shared palette. Nothing is loaded from the site. Decorative: the address is written next to it.
 */
export function SiteMark({
  url,
  title,
  size = 'md'
}: {
  url: string
  title: string
  size?: keyof typeof SIZE
}): ReactElement {
  return (
    <Avatar aria-hidden className={cn('shrink-0', SIZE[size])}>
      {/* Dark ink on every palette colour (≥ 6:1), the same in both themes, like the desktop's tile. */}
      <AvatarFallback
        className="rounded-[inherit] font-semibold text-lime-foreground"
        style={{ background: hostColor(url) }}
      >
        {siteInitial(url, title)}
      </AvatarFallback>
    </Avatar>
  )
}
