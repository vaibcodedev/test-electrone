import type { ReactElement } from 'react'
import { Badge } from '@/components/ui/badge'
import { SettingsRow, SettingsSection } from '@/components/common/form/settings-section'
import { telegramStage } from '../../model/telegram'
import { TelegramBotRow } from '../telegram-bot-row'
import { TelegramConnected } from '../telegram-connected'
import { TelegramPairing } from '../telegram-pairing'
import { TelegramTokenField } from '../telegram-token-field'
import { useTelegramStatus } from './use-telegram-status'

/**
 * Settings → Telegram (a registry card): links, ideas, notes, code and photos sent from the phone to the person's
 * own bot. Steps: the token → pairing the chat by a one-time code → working (on/off, state, «Відв’язати»).
 */
export function TelegramSection(): ReactElement | null {
  const status = useTelegramStatus()
  if (!status) return null
  const stage = telegramStage(status)
  return (
    <SettingsSection
      id="telegram"
      title="Telegram"
      hint="Надсилайте з телефона посилання, ідеї, нотатки, код і фото своєму боту — Vault забирає їх, поки запущений. Без сервера й відкритих портів; повідомлення проходять через Telegram, тож паролі й секрети туди не пишіть."
    >
      {stage === 'unavailable' && (
        <SettingsRow label="Недоступно" hint={status.unavailable ?? undefined}>
          <Badge variant="soft">вимкнено</Badge>
        </SettingsRow>
      )}
      {stage === 'token' && <TelegramTokenField />}
      {(stage === 'pairing' || stage === 'connected') && <TelegramBotRow status={status} />}
      {stage === 'pairing' && <TelegramPairing status={status} />}
      {stage === 'connected' && <TelegramConnected status={status} />}
      {status.error && stage !== 'unavailable' && (
        <p role="status" className="px-1 text-caption text-destructive">
          {status.error}
        </p>
      )}
    </SettingsSection>
  )
}
