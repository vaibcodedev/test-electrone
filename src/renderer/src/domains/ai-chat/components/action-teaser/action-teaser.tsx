import type { ReactElement } from 'react'
import type { AiAction } from '@shared/domain/ai-actions'
import { cn } from '@/lib/utils'
import { teaserOf } from '../../model/action-text'

/** The card's teaser lines: code keeps its font, the rest is quiet text. */
export function Teaser({ action }: { action: AiAction }): ReactElement | null {
  const lines = teaserOf(action)
  if (!lines.length) return null
  const code = action.type === 'create_snippet' || action.type === 'create_component'
  const list =
    action.type === 'create_checklist' ||
    (action.type === 'create_card' && action.checks.length > 0)
  return (
    <ul
      className={cn(
        'flex min-w-0 flex-col gap-0.5 text-caption text-muted-foreground',
        code && 'font-mono'
      )}
    >
      {lines.map((l, i) => (
        <li key={i} className="truncate">
          {list ? `· ${l}` : l}
        </li>
      ))}
    </ul>
  )
}
