import type { ReactElement } from 'react'
import { RefreshCw, Sparkles } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'

/**
 * «Є оновлення»: an ink plate (like the update plate in Vault's sidebar) above the screens, with one lime button. Not
 * dismissable on purpose: the old code keeps running until the restart, which loses nothing.
 */
export function AppUpdateBannerView({ onRestart }: { onRestart: () => void }): ReactElement {
  return (
    <div className="px-[max(0.5rem,env(safe-area-inset-left))] pt-[max(0.5rem,env(safe-area-inset-top))]">
      <Card
        role="status"
        className="flex-row items-center gap-3 rounded-[22px] bg-ink p-3 text-ink-foreground"
      >
        <span className="grid size-8 shrink-0 place-items-center rounded-full bg-ink-foreground/10 text-ink-accent">
          <Sparkles className="size-4" />
        </span>
        <div className="min-w-0 flex-1">
          <div className="text-body font-semibold">Є оновлення</div>
          <div className="text-caption text-ink-muted">Введене й не надіслане не загубиться</div>
        </div>
        <Button variant="lime" size="lg" className="shrink-0" onClick={onRestart}>
          <RefreshCw /> Перезапустити
        </Button>
      </Card>
    </div>
  )
}
