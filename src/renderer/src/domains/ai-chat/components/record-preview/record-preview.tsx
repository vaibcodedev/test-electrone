import type { ReactElement } from 'react'
import { AI_ACTIONS, parseLocalWhen, type AiAction } from '@shared/domain/ai-actions'
import type { AiActionPreview } from '@shared/domain/ai-chat'
import { EventDate } from '@/components/common/data/event-date'
import { summaryOf, whenOf } from '../../model/action-text'
import { ActionBody } from '../action-view'

/**
 * The record as it will look after «Застосувати»: the module's reading view rebuilt from the action (the title
 * as on the record page, Markdown through the app's renderer, code highlighted, checklist rows, the event's date
 * block). The modules' own panes need a saved record, so the pieces are the shared ones they use.
 */
export function RecordPreview({
  action,
  preview
}: {
  action: AiAction
  preview: AiActionPreview
}): ReactElement {
  const facts = preview.fields.filter((f) => f.label !== 'Коли')
  const title = (action as Record<string, unknown>)[AI_ACTIONS[action.type].titleKey]
  const edit = action.type === 'append_text' || action.type === 'add_tags'
  const date = action.type === 'create_event' ? parseLocalWhen(action.start) : null
  return (
    <article className="flex min-w-0 flex-col gap-5">
      <header className="flex min-w-0 items-start gap-3">
        {action.type === 'create_event' && (
          <EventDate
            when={date?.at ?? null}
            withTime={!!date && !date.allDay}
            title={whenOf(action)}
          />
        )}
        <div className="flex min-w-0 flex-1 flex-col gap-1.5">
          <h2 className="font-display text-headline leading-tight wrap-anywhere">
            {edit ? preview.title : typeof title === 'string' ? title : ''}
          </h2>
          {facts.length > 0 && (
            <p className="flex flex-wrap gap-x-3 gap-y-1 text-caption text-muted-foreground">
              {facts.map((f) => (
                <span key={f.label}>
                  {f.label}: <span className="text-foreground">{f.value}</span>
                </span>
              ))}
            </p>
          )}
          {action.type === 'create_checklist' && (
            <p className="text-caption text-muted-foreground">{summaryOf(action, preview)}</p>
          )}
        </div>
      </header>
      <ActionBody action={action} preview={preview} />
    </article>
  )
}
