import type { ReactElement } from 'react'
import { Copy, ExternalLink } from 'lucide-react'
import type { TelegramStatus } from '@shared/domain/telegram'
import { useApiMutation } from '@/api/query'
import { openUrl } from '@/lib/platform/open-url'
import { Button } from '@/components/ui/button'
import { Item, ItemActions, ItemContent, ItemDescription, ItemTitle } from '@/components/ui/item'
import { copyText } from '@/components/common/actions/copy-text'
import { SettingsRow } from '@/components/common/form/settings-section'
import { botName, countdownText, spacedCode } from '../../model/telegram'
import { useTimeLeft } from './use-time-left'

/**
 * Pairing the chat: a one-time code (10 minutes) that only the person at this computer sees. «/start КОД» sent to
 * the bot makes that chat the only one it takes records from.
 */
export function TelegramPairing({ status }: { status: TelegramStatus }): ReactElement {
  const start = useApiMutation('telegram', 'startPairing')
  const left = useTimeLeft(status.pairing?.expiresAt)
  const code = status.pairing && left > 0 ? status.pairing.code : null
  if (!code)
    return (
      <SettingsRow
        label="Чат ще не прив’язано"
        hint="Отримайте одноразовий код і надішліть його боту — після цього бот прийматиме повідомлення лише з вашого чату."
      >
        <Button
          size="sm"
          variant="subtle"
          disabled={start.isPending}
          onClick={() => start.mutate(undefined)}
        >
          Отримати код
        </Button>
      </SettingsRow>
    )
  const command = `/start ${code}`
  return (
    <Item size="sm" className="bg-card" data-testid="telegram-pairing">
      <ItemContent className="min-w-0 gap-1">
        <ItemTitle className="font-display text-stat-sm font-normal tracking-widest tabular-nums">
          {spacedCode(code)}
        </ItemTitle>
        <ItemDescription className="text-caption">
          Надішліть {botName(status)} повідомлення{' '}
          <span className="font-mono text-foreground">{command}</span>. Код діє ще{' '}
          {countdownText(left)}.
        </ItemDescription>
      </ItemContent>
      <ItemActions className="flex-wrap justify-end">
        {status.botUsername && (
          <Button
            size="sm"
            variant="subtle"
            onClick={() =>
              void openUrl(`https://t.me/${encodeURIComponent(status.botUsername!)}?start=${code}`)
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
        <Button
          size="sm"
          variant="soft"
          disabled={start.isPending}
          onClick={() => start.mutate(undefined)}
        >
          Новий код
        </Button>
      </ItemActions>
    </Item>
  )
}
