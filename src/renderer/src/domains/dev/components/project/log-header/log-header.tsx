import type { ReactElement, ReactNode } from 'react'
import { ExternalLink, Square } from 'lucide-react'
import type { RunningScript } from '@shared/domain/dev'
import { useElapsed } from '@/hooks/ui/use-elapsed'
import { fmtElapsed } from '@/lib/format/format'
import { openUrl } from '@/lib/platform/open-url'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { linesLabel, runStateLabel } from '../../../model/log-labels'

const DOT: Record<RunningScript['status'], string> = {
  running: 'animate-pulse bg-(--code-keyword)',
  exited: 'bg-(--code-dim)',
  failed: 'bg-(--code-invalid)'
}

const STATE_TEXT: Record<RunningScript['status'], string> = {
  running: 'text-(--code-keyword)',
  exited: 'text-(--code-dim)',
  failed: 'text-(--code-invalid)'
}

/**
 * Title bar of the log: the script, its state, how long it runs (or ran), how many lines, then the run's own buttons
 * (its address, «Зупинити») and the tools of the log in `children`.
 */
export function LogHeader({
  run,
  lines,
  capped,
  onStop,
  children
}: {
  run: RunningScript
  lines: number
  capped: boolean
  onStop: () => void
  children: ReactNode
}): ReactElement {
  const running = run.status === 'running'
  const elapsed = useElapsed(running ? run.startedAt : undefined)
  const duration = running
    ? elapsed
    : Math.max((run.finishedAt ?? run.startedAt) - run.startedAt, 0)
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 border-b border-(--code-control) px-3 py-1.5">
      <div className="flex min-w-0 items-center gap-2 text-meta text-(--code-dim)">
        <span aria-hidden className={cn('size-2 shrink-0 rounded-full', DOT[run.status])} />
        <span className="max-w-40 truncate font-mono text-caption font-medium text-(--code-fg)">
          {run.script}
        </span>
        <span className={cn('font-medium whitespace-nowrap', STATE_TEXT[run.status])}>
          {runStateLabel(run)}
        </span>
        <span className="whitespace-nowrap tabular-nums" title="Час виконання">
          {fmtElapsed(duration)}
        </span>
        <span className="whitespace-nowrap tabular-nums">{linesLabel(lines, capped)}</span>
      </div>
      <div className="ml-auto flex items-center gap-2">
        {run.url && (
          <Button
            size="xs"
            variant="code"
            aria-label={`Відкрити ${run.url}`}
            onClick={() => openUrl(run.url!)}
          >
            <ExternalLink />
            <span className="@max-2xl/log:hidden">{run.url.replace(/^https?:\/\//, '')}</span>
          </Button>
        )}
        {running && (
          <Button size="xs" variant="code" aria-label="Зупинити" onClick={onStop}>
            <Square />
            <span className="@max-2xl/log:hidden">Зупинити</span>
          </Button>
        )}
        {children}
      </div>
    </div>
  )
}
