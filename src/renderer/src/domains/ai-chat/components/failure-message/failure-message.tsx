import type { ReactElement } from 'react'
import { useNavigate } from 'react-router'
import { RotateCcw, Settings } from 'lucide-react'
import { Bubble, BubbleContent } from '@/components/ui/bubble'
import { Button } from '@/components/ui/button'
import { Message, MessageContent } from '@/components/ui/message'
import { sendMessage, type Outgoing } from '../../store'

/** A request that failed: the reason, «Повторити», and the AI settings when the fix is there. */
export function FailureMessage({
  failure
}: {
  failure: Outgoing & { message: string }
}): ReactElement {
  const navigate = useNavigate()
  // The limit, a key, a model: the fix is in the settings.
  const settings = /Налаштування|налаштуваннях|ключ|ліміт|модел/i.test(failure.message)
  return (
    <Message align="start">
      <MessageContent>
        <Bubble variant="destructive">
          <BubbleContent role="alert">{failure.message}</BubbleContent>
        </Bubble>
        <div className="flex flex-wrap gap-2">
          <Button
            variant="soft"
            size="sm"
            onClick={() =>
              void sendMessage({
                text: failure.text,
                context: failure.context,
                search: failure.search,
                page: failure.page,
                retry: failure.retry
              })
            }
          >
            <RotateCcw />
            Повторити
          </Button>
          {settings && (
            <Button variant="ghost" size="sm" onClick={() => navigate('/settings#ai')}>
              <Settings />
              Налаштування ШІ
            </Button>
          )}
        </div>
      </MessageContent>
    </Message>
  )
}
