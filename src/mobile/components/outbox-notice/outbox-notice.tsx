import type { ReactElement } from 'react'
import { CircleAlert, CircleCheck } from 'lucide-react'
import { PROBLEM_TEXT, type OutboxView } from '../../lib/outbox-controller'

/**
 * Where adding stands, over a screen's content: why sending stopped (no network, an old storage — «Оновити сховище»)
 * and, for a moment, what Vault has just added or refused. Nothing when all is well.
 */
export function OutboxNotice({
  view
}: {
  view: Pick<OutboxView, 'problem' | 'notice'>
}): ReactElement | null {
  if (!view.problem && !view.notice) return null
  return (
    <div className="flex flex-col gap-2">
      {view.notice && (
        <p
          role="status"
          className="flex items-start gap-2 rounded-2xl bg-surface px-4 py-3 text-body wrap-anywhere"
        >
          <CircleCheck aria-hidden className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
          {view.notice}
        </p>
      )}
      {view.problem && (
        <p
          role="status"
          className="flex items-start gap-2 rounded-2xl bg-warn/12 px-4 py-3 text-body text-warn"
        >
          <CircleAlert aria-hidden className="mt-0.5 size-4 shrink-0" />
          {PROBLEM_TEXT[view.problem]}
        </p>
      )}
    </div>
  )
}
