import type { ReactElement } from 'react'
import { Copy, ExternalLink } from 'lucide-react'
import { openUrl } from '@/lib/platform/open-url'
import { Button } from '@/components/ui/button'
import { Item, ItemActions, ItemContent, ItemDescription, ItemTitle } from '@/components/ui/item'
import { copyText } from '@/components/common/actions/copy-text'
import { botName, countdownText, spacedCode } from '../../model/telegram'

/**
 * The code waiting for «/start КОД»: big digits, what to send and to whom, the time left, «Відкрити бота» (a
 * t.me link with the code ready), «Скопіювати» and «Новий код».
 */
export function TelegramPairingCode({
  code,
  leftMs,
  botUsername,
  pending,
  onNewCode
}: {
  code: string
  leftMs: number
  botUsername: string | null
  pending: boolean
  onNewCode: () => void
}): ReactElement {
  const command = `/start ${code}`
  return (
    <Item size="sm" className="bg-card" data-testid="telegram-pairing">
      <ItemContent className="min-w-0 gap-1">
        <ItemTitle className="font-display text-stat-sm font-normal tracking-widest tabular-nums">
          {spacedCode(code)}
        </ItemTitle>
        <ItemDescription className="line-clamp-none text-caption">
          Надішліть {botName({ botUsername })} повідомлення{' '}
          <span className="font-mono text-foreground">{command}</span>. Код діє ще{' '}
          {countdownText(leftMs)}.
        </ItemDescription>
      </ItemContent>
      <ItemActions className="flex-wrap justify-end">
        {botUsername && (
          <Button
            size="sm"
            variant="subtle"
            onClick={() =>
              void openUrl(`https://t.me/${encodeURIComponent(botUsername)}?start=${code}`)
            }
          >
            <ExternalLink data-icon="inline-start" /> Відкрити бота
          </Button>
        )}
        <Button
          size="sm"
          variant="soft"
          onClick={() => void copyText(command, 'Команду скопійовано')}
        >
          <Copy data-icon="inline-start" /> Скопіювати
        </Button>
        <Button size="sm" variant="soft" disabled={pending} onClick={onNewCode}>
          Новий код
        </Button>
      </ItemActions>
    </Item>
  )
}
