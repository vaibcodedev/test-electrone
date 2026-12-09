import type { ReactElement } from 'react'
import { ArrowDownToLine, RefreshCw } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import type { ShownUpdate } from './update-banner-model'
import { versionOf } from './update-banner-model'

interface Props {
  update: ShownUpdate
  installing: boolean
  onInstall: () => void
}

/** Folded sidebar: a round ink plate with one lime button; the version and the percent go to the tooltip. */
export function UpdateBannerFolded({ update, installing, onInstall }: Props): ReactElement {
  const downloading = update.state === 'downloading'
  const ready = update.state === 'ready'
  const label = downloading
    ? `Оновлення завантажується · ${update.percent}%`
    : ready
      ? 'Оновити'
      : 'Завантажити оновлення'
  return (
    <Card className="mx-auto grid size-10 place-items-center gap-0 rounded-full bg-ink p-0 text-ink-foreground">
      {downloading ? (
        <span role="status" className="grid size-8 place-items-center rounded-full text-ink-accent">
          <ArrowDownToLine className="size-4" aria-hidden />
          <span className="sr-only">{label}</span>
        </span>
      ) : (
        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              key={update.state}
              variant="lime"
              size="icon-sm"
              className="animate-enter rounded-full"
              aria-label={label}
              disabled={installing}
              onClick={onInstall}
            >
              {ready ? <RefreshCw /> : <ArrowDownToLine />}
            </Button>
          </TooltipTrigger>
          <TooltipContent side="right">
            {label} · Vault {versionOf(update)}
          </TooltipContent>
        </Tooltip>
      )}
    </Card>
  )
}
