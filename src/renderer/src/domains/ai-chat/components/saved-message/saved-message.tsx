import { memo, type ReactElement } from 'react'
import { CircleSlash } from 'lucide-react'
import type { AiChatMessage } from '@shared/domain/ai-chat'
import { Bubble, BubbleContent } from '@/components/ui/bubble'
import { Marker, MarkerContent, MarkerIcon } from '@/components/ui/marker'
import { Message, MessageContent } from '@/components/ui/message'
import { Markdown } from '@/components/common/editor/markdown'
import { plural } from '@/lib/format/format'
import { ActionCard } from '../action-card'
import { AnswerActions } from '../answer-actions'
import { MessageSources } from '../message-sources'
import { QuestionMessage } from '../question-message'

/** One saved turn. Memoized: typing in the composer or a new answer doesn't re-render the older ones. */
export const SavedMessage = memo(function SavedMessage({
  message,
  chatId,
  onRetry
}: {
  message: AiChatMessage
  chatId: string
  onRetry?: () => void
}): ReactElement {
  if (message.role === 'user')
    return (
      <QuestionMessage
        text={message.text}
        context={message.context}
        search={message.searched}
        at={message.at}
      />
    )
  return (
    <Message align="start">
      <MessageContent className="gap-3">
        {message.text && (
          <Bubble variant="answer">
            <BubbleContent>
              {/* Code in a narrow panel wraps instead of scrolling sideways; its copy button is the Markdown's own.
                  untrusted: a model that read a captured page could put the user's data into a link or a picture. */}
              <Markdown
                source={message.text}
                untrusted
                className="[&_pre]:whitespace-pre-wrap [&_pre]:wrap-anywhere"
              />
            </BubbleContent>
          </Bubble>
        )}
        {message.actions.map((a) => (
          <ActionCard key={a.id} action={a} chatId={chatId} messageId={message.id} />
        ))}
        {message.skipped > 0 && (
          <Marker>
            <MarkerIcon>
              <CircleSlash />
            </MarkerIcon>
            <MarkerContent>
              ШІ запропонував ще {message.skipped} {plural(message.skipped, ['дію', 'дії', 'дій'])}{' '}
              у незрозумілому форматі — їх пропущено
            </MarkerContent>
          </Marker>
        )}
        <MessageSources message={message} />
        <AnswerActions message={message} onRetry={onRetry} />
      </MessageContent>
    </Message>
  )
})
