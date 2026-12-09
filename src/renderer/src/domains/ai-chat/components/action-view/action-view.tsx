import type { ReactElement } from 'react'
import type { AiAction } from '@shared/domain/ai-actions'
import type { AiActionPreview } from '@shared/domain/ai-chat'
import { ACTION_BODIES } from './action-bodies'

/** The full preview's body: the record as it will look (RecordPreview puts the title above), per action kind. */
export function ActionBody({
  action,
  preview
}: {
  action: AiAction
  preview: AiActionPreview
}): ReactElement | null {
  // The kind picks its own renderer: the cast only tells TypeScript the action is that renderer's kind.
  const render = ACTION_BODIES[action.type] as (
    action: AiAction,
    preview: AiActionPreview
  ) => ReactElement | null
  return render(action, preview)
}
