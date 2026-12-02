import type { ReactElement } from 'react'
import { openUrl } from '@/lib/platform/open-url'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { isUrl, LIBRARY_LINKS, type LibraryLinks } from '../model/constants'

/**
 * Opens npm / GitHub / docs in the system browser. `subtle` on a card (surface); `soft` in the record header,
 * which is card itself — subtle (= bg-card) would read as plain text there.
 */
export function LinkButtons({
  lib,
  onInk,
  variant = 'subtle'
}: {
  lib: LibraryLinks
  onInk?: boolean
  variant?: 'subtle' | 'soft'
}): ReactElement | null {
  const links = LIBRARY_LINKS.map((l) => ({ ...l, url: lib[l.key] })).filter((l) => isUrl(l.url))
  if (!links.length) return null
  return (
    <div className="flex flex-wrap gap-1">
      {links.map((l) => (
        <Button
          key={l.label}
          variant={variant}
          size="xs"
          className={cn(
            onInk && 'bg-ink-foreground/10 text-ink-foreground hover:bg-ink-foreground/15'
          )}
          onClick={(e) => {
            e.stopPropagation()
            void openUrl(l.url)
          }}
        >
          <l.icon />
          {l.label}
        </Button>
      ))}
    </div>
  )
}
