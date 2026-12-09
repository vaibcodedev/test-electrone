import type { ReactElement } from 'react'
import type { TelegramStatus } from '@shared/domain/telegram'
import { useApiMutation } from '@/api/query'
import { Button } from '@/components/ui/button'
import { SettingsRow } from '@/components/common/form/settings-section'
import { TelegramPairingCode } from '../telegram-pairing-code'
import { useTimeLeft } from './use-time-left'

/**
 * Pairing the chat: a one-time code (10 minutes) that only the person at this computer sees. «/start КОД» sent to
 * the bot makes that chat the only one it takes records from. Asking for a code switches the bot on too.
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
  return (
    <TelegramPairingCode
      code={code}
      leftMs={left}
      botUsername={status.botUsername}
      pending={start.isPending}
      onNewCode={() => start.mutate(undefined)}
    />
  )
}
