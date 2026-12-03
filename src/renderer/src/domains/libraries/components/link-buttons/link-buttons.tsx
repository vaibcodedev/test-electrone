import type { ReactElement } from 'react'
import { openUrl } from '@/lib/platform/open-url'
import { Button } from '@/components/ui/button'
import { libraryLinks, type LibraryLinks } from '../../model/constants'

/**
 * Opens npm / GitHub / docs in the system browser. `subtle` on a card (its state layer follows the card's surface,
 * ink included); `soft` in the record header.
 */
export function LinkButtons({
  lib,
  variant = 'subtle'
}: {
  lib: LibraryLinks
  variant?: 'subtle' | 'soft'
}): ReactElement | null {
  const links = libraryLinks(lib)
  if (!links.length) return null
  return (
    <div className="flex flex-wrap gap-1">
      {links.map((l) => (
        <Button
          key={l.label}
          variant={variant}
          size="xs"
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
