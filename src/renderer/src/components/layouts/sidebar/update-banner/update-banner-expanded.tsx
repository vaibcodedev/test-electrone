import type { ReactElement } from 'react'
import { ArrowDownToLine, RefreshCw, Sparkles } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Progress } from '@/components/ui/progress'
import type { ShownUpdate } from './update-banner-model'
import { versionOf } from './update-banner-model'

interface Props {
  update: ShownUpdate
  installing: boolean
  onInstall: () => void
}

/**
 * Full plate. The lower slot is as tall as the button (`h-8`) in every state: the progress bar sits in the
 * middle of it, so «Завантаження» → «Оновити» swaps the content without changing the plate's height; the parts
 * that differ fade in again (`key` + `animate-enter`).
 */
export function UpdateBannerExpanded({ update, installing, onInstall }: Props): ReactElement {
  const downloading = update.state === 'downloading'
  const ready = update.state === 'ready'
  const Icon = ready ? Sparkles : ArrowDownToLine
  return (
    <Card className="mx-2 gap-3 rounded-[22px] bg-ink p-3 text-ink-foreground" role="status">
      <div key={`head-${update.state}`} className="flex animate-enter items-center gap-2.5">
        <span className="grid size-8 shrink-0 place-items-center rounded-full bg-ink-foreground/10 text-ink-accent">
          <Icon className="size-4" />
        </span>
        <div className="min-w-0 flex-1">
          <div className="truncate text-caption font-semibold">
            {downloading ? 'Оновлення' : ready ? 'Оновлення готове' : 'Є нова версія'}
          </div>
          <div className="truncate text-meta text-ink-muted">
            {downloading ? `Завантажується · ${update.percent}%` : `Vault ${versionOf(update)}`}
          </div>
        </div>
      </div>
      <div key={`slot-${update.state}`} className="grid h-8 animate-enter items-center">
        {downloading ? (
          <Progress
            value={update.percent}
            aria-label="Завантаження оновлення"
            className="h-1.5 bg-ink-foreground/15 *:data-[slot=progress-indicator]:bg-lime"
          />
        ) : (
          <Button
            variant="lime"
            size="sm"
            className="w-full"
            disabled={installing}
            onClick={onInstall}
          >
            {ready ? <RefreshCw /> : <ArrowDownToLine />}
            {ready ? 'Оновити' : 'Завантажити'}
          </Button>
        )}
      </div>
    </Card>
  )
}
