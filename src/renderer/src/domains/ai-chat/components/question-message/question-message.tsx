import type { ReactElement } from 'react'
import type { EntityRef } from '@shared/domain/common'
import { ENTITY_META } from '@shared/entity-types'
import { Bubble, BubbleContent } from '@/components/ui/bubble'
import { Message, MessageContent, MessageFooter } from '@/components/ui/message'
import { MessageTime } from '../message-time'

/** A question of the person: the bubble, then the context it was asked with and the time. */
export function QuestionMessage({
  text,
  context,
  search,
  at
}: {
  text: string
  context: EntityRef | null
  search: boolean
  at?: number
}): ReactElement {
  const notes = [
    context ? `Контекст: ${ENTITY_META[context.type].label.toLocaleLowerCase('uk')}` : '',
    search ? 'з пошуком у базі' : ''
  ].filter(Boolean)
  return (
    <Message align="end">
      <MessageContent className="gap-1.5">
        <Bubble align="end">
          <BubbleContent className="whitespace-pre-wrap">{text}</BubbleContent>
        </Bubble>
        {(notes.length > 0 || at) && (
          <MessageFooter className="max-w-[85%] pr-1">
            <span className="min-w-0 truncate">{notes.join(' · ')}</span>
            {at && <MessageTime at={at} />}
          </MessageFooter>
        )}
      </MessageContent>
    </Message>
  )
}
