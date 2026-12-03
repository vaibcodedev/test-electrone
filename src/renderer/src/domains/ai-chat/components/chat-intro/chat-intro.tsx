import type { ReactElement } from 'react'
import { Sparkles } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { EmptyState } from '@/components/common/feedback/empty-state'
import { APP_STARTS, RECORD_STARTS, type Start } from '../../model/chat-thread'

/** A new chat: what the chat can do, and starts that are about this app. */
export function ChatIntro({
  hasContext,
  onStart
}: {
  hasContext: boolean
  onStart: (start: Start) => void
}): ReactElement {
  const starts = hasContext ? RECORD_STARTS : APP_STARTS
  return (
    <EmptyState
      icon={Sparkles}
      title="Чим допомогти?"
      hint="Спитайте про Vault чи свої записи або попросіть створити чек-лист, нотатку, картку, подію, слово… ШІ покаже, як це виглядатиме, — застосовуєте ви."
      className="my-auto py-8"
      action={
        <div className="flex flex-wrap justify-center gap-2">
          {starts.map((s) => (
            <Button key={s.label} variant="soft" size="sm" onClick={() => onStart(s)}>
              {s.label}
            </Button>
          ))}
        </div>
      }
    />
  )
}
