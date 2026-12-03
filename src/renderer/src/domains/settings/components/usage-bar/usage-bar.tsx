import type { ReactElement } from 'react'
import { fmtBytes } from '@/lib/format/format'
import { cn } from '@/lib/utils'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { share, type StoragePart } from '../../model/storage'

/**
 * Thin segmented bar (dataviz «segmented bar»): one whole split into parts, 8px, fully rounded ends, a 2px
 * gap between parts, no text inside; the legend below names them and the tooltip gives the share. A part too
 * small to see still gets 4px.
 */
export function UsageBar({ parts, total }: { parts: StoragePart[]; total: number }): ReactElement {
  const shown = parts.filter((p): p is StoragePart & { bytes: number } => !!p.bytes)
  return (
    <div
      role="img"
      aria-label={shown.map((p) => `${p.label} ${fmtBytes(p.bytes)}`).join(', ')}
      className="flex h-2 w-full gap-0.5 overflow-hidden rounded-full"
    >
      {shown.map((p) => (
        <Tooltip key={p.key}>
          <TooltipTrigger asChild>
            <span className={cn('h-full min-w-1 basis-0', p.fill)} style={{ flexGrow: p.bytes }} />
          </TooltipTrigger>
          <TooltipContent>
            {p.label} — {fmtBytes(p.bytes)} · {share(p.bytes, total)}
          </TooltipContent>
        </Tooltip>
      ))}
    </div>
  )
}
