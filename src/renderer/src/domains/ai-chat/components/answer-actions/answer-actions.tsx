import type { ReactElement } from 'react'
import { Copy, RotateCcw } from 'lucide-react'
import type { AiChatMessage } from '@shared/domain/ai-chat'
import { cn } from '@/lib/utils'
import { MessageFooter } from '@/components/ui/message'
import { IconAction } from '@/components/common/actions/icon-action'
import { copyText } from '@/components/common/actions/copy-text'
import { MessageTime } from '../message-time'

/**
 * An answer's own actions under it — «Скопіювати», «Повторити відповідь» on the last one, the time. The last
 * answer shows them always (what you act on next); earlier ones — on hover or keyboard focus (WCAG 2.4.7).
 */
export function AnswerActions({
  message,
  onRetry
}: {
  message: AiChatMessage
  onRetry?: () => void
}): ReactElement {
  return (
    <MessageFooter
      className={cn(
        '-mt-1 -ml-1.5 gap-0.5 px-0 transition-opacity',
        !onRetry &&
          'opacity-0 group-hover/message:opacity-100 group-focus-within/message:opacity-100 focus-within:opacity-100'
      )}
    >
      {message.text && (
        <IconAction label="Скопіювати відповідь" onClick={() => void copyText(message.text)}>
          <Copy />
        </IconAction>
      )}
      {onRetry && (
        <IconAction label="Повторити відповідь" onClick={onRetry}>
          <RotateCcw />
        </IconAction>
      )}
      <span className="ml-1.5">
        <MessageTime at={message.at} />
      </span>
    </MessageFooter>
  )
}
