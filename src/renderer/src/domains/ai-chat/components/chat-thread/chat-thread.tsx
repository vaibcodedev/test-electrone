import type { ReactElement, ReactNode } from 'react'
import { useLocation } from 'react-router'
import type { AiChat } from '@shared/domain/ai-chat'
import {
  MessageScroller,
  MessageScrollerButton,
  MessageScrollerContent,
  MessageScrollerItem,
  MessageScrollerProvider,
  MessageScrollerViewport
} from '@/components/ui/message-scroller'
import { retryLast, useChatSession } from '../../store'
import { COLUMN, TURN } from '../../model/chat-thread'
import { ChatIntro } from '../chat-intro'
import { SavedMessage } from '../saved-message'
import { QuestionMessage } from '../question-message'
import { ThinkingMessage } from '../thinking-message'
import { FailureMessage } from '../failure-message'

/**
 * The conversation (shadcn MessageScroller: follows the answer, keeps the question in view, «до останнього»
 * when scrolled away) in a readable column. The content is a `log` region: a new answer is read out.
 */
export function ChatThread({
  chat,
  hasContext,
  onStart,
  footer
}: {
  chat: AiChat | null
  hasContext: boolean
  /** A start was picked: fill the composer with its text, or ask it right away (`send`). */
  onStart: (text: string, send: boolean) => void
  footer?: ReactNode
}): ReactElement {
  const pending = useChatSession((s) => s.pending)
  const failure = useChatSession((s) => s.failure)
  const { pathname, search } = useLocation()
  // «Повторити відповідь» in flight (or failed): the turn it replaces steps aside.
  const replacing = !!(pending?.retry || (failure?.retry && !pending))
  const all = chat?.messages ?? []
  const messages = replacing ? all.slice(0, -2) : all
  const empty = !messages.length && !pending && !failure
  const last = messages[messages.length - 1]
  return (
    <MessageScrollerProvider autoScroll defaultScrollPosition="end">
      <MessageScroller className="min-h-0 flex-1">
        <MessageScrollerViewport aria-label="Повідомлення чату" className="px-4">
          {/* pb-10: the last message can always scroll clear of the composer, not stop flush against it. */}
          <MessageScrollerContent
            className={`${COLUMN} gap-4 pt-4 pb-10`}
            aria-label="Повідомлення"
          >
            {empty && (
              <ChatIntro hasContext={hasContext} onStart={(s) => onStart(s.text, !!s.send)} />
            )}
            {messages.map((m) => (
              <MessageScrollerItem
                key={m.id}
                messageId={m.id}
                scrollAnchor={m.role === 'user'}
                className={m.role === 'user' ? TURN : undefined}
              >
                <SavedMessage
                  message={m}
                  chatId={chat!.id}
                  onRetry={
                    m === last && m.role === 'assistant' && !pending && chat
                      ? () => retryLast(chat, `${pathname}${search}`)
                      : undefined
                  }
                />
              </MessageScrollerItem>
            ))}
            {pending && (
              <>
                <MessageScrollerItem messageId="pending-question" scrollAnchor className={TURN}>
                  <QuestionMessage
                    text={pending.text}
                    context={pending.context}
                    search={pending.search}
                  />
                </MessageScrollerItem>
                <MessageScrollerItem messageId="pending-answer">
                  <ThinkingMessage search={pending.search} />
                </MessageScrollerItem>
              </>
            )}
            {failure && !pending && (
              <>
                <MessageScrollerItem messageId="failed-question" scrollAnchor className={TURN}>
                  <QuestionMessage
                    text={failure.text}
                    context={failure.context}
                    search={failure.search}
                  />
                </MessageScrollerItem>
                <MessageScrollerItem messageId="failed-answer">
                  <FailureMessage failure={failure} />
                </MessageScrollerItem>
              </>
            )}
            {footer}
          </MessageScrollerContent>
        </MessageScrollerViewport>
        <MessageScrollerButton />
      </MessageScroller>
    </MessageScrollerProvider>
  )
}
