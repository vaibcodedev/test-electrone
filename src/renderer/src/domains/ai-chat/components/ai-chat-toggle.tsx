import type { ReactElement } from 'react'
import { Sparkles } from 'lucide-react'
import { AI_CHAT_SHORTCUT } from '@/app/shortcuts'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { Kbd, KbdGroup } from '@/components/ui/kbd'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { useUi } from '@/stores/ui-store'

/** «ШІ» in the title bar, at its right end — over the column the panel opens in. */
export function AiChatToggle(): ReactElement {
  const open = useUi((s) => s.aiChatOpen)
  const toggle = useUi((s) => s.toggleAiChat)
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Button
          variant="ghost"
          size="sm"
          data-ai-chat-toggle=""
          aria-label="Чат ШІ"
          aria-expanded={open}
          aria-controls="ai-chat"
          aria-keyshortcuts="Control+J"
          onClick={toggle}
          className={cn(
            'no-drag text-muted-foreground hover:bg-card hover:text-foreground',
            open && 'bg-card text-foreground'
          )}
        >
          <Sparkles />
          ШІ
        </Button>
      </TooltipTrigger>
      <TooltipContent side="bottom" className="flex items-center gap-2">
        Чат ШІ
        <KbdGroup>
          {AI_CHAT_SHORTCUT.keys.map((k) => (
            <Kbd key={k}>{k}</Kbd>
          ))}
        </KbdGroup>
      </TooltipContent>
    </Tooltip>
  )
}
