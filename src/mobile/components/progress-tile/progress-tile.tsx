import type { ReactElement } from 'react'
import { ProgressLine } from '@/components/common/data/progress-line'
import type { Progress } from '../../model/types'

/** A checklist's progress as in Vault: «4/10» in display type beside its segments and «Готово 4 з 10». */
export function ProgressTile({ progress }: { progress: Progress }): ReactElement {
  return (
    <section className="flex items-center gap-4 rounded-3xl px-5 py-4 inset-ring inset-ring-border">
      <p aria-hidden className="shrink-0 font-display text-stat tabular-nums leading-none">
        {progress.done}
        <span className="text-muted-foreground">/{progress.total}</span>
      </p>
      <ProgressLine
        value={progress.done}
        total={progress.total}
        states={progress.states}
        label={progress.label}
        className="min-w-0 flex-1"
      />
    </section>
  )
}
