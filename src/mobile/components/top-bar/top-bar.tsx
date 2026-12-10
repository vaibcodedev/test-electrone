import type { ReactElement, ReactNode } from 'react'
import { ChevronLeft } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { goBack } from '../../lib/route'

/**
 * The row on the frame above a screen, below the status bar: «‹ Розділ» back (like Vault's back link over a record)
 * and the screen's actions. It stays at the top while the page scrolls: an installed app has no browser «Back».
 */
export function TopBar({
  back,
  children
}: {
  /** Where «back» leads when the app was opened right here, and the name of that screen. */
  back?: { href: string; label: string }
  children?: ReactNode
}): ReactElement {
  return (
    <div className="safe-top sticky top-0 z-20 -mx-2 flex items-center gap-2 bg-background px-2 pb-2">
      {back && (
        <Button
          variant="soft"
          size="lg"
          className="min-w-0 pr-5 pl-3"
          onClick={() => goBack(back.href)}
        >
          <ChevronLeft />
          <span className="truncate">{back.label}</span>
        </Button>
      )}
      {children && <div className="ml-auto flex shrink-0 items-center gap-2">{children}</div>}
    </div>
  )
}
