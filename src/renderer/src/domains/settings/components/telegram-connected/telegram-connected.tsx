import type { ReactElement } from 'react'
import type { TelegramStatus } from '@shared/domain/telegram'
import { useApiMutation } from '@/api/query'
import { fmtDateTime } from '@/lib/format/format'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Switch } from '@/components/ui/switch'
import { Confirm } from '@/components/common/feedback/confirm'
import { SettingsRow } from '@/components/common/form/settings-section'
import { stateBadge } from '../../model/telegram'

/** The paired bot: on/off with its state, what came in since the start, «Відв’язати». */
export function TelegramConnected({ status }: { status: TelegramStatus }): ReactElement {
  const setEnabled = useApiMutation('telegram', 'setEnabled')
  const unpair = useApiMutation('telegram', 'unpair', { successMessage: 'Чат відв’язано' })
  const badge = stateBadge(status)
  const hint = status.lastAddedAt
    ? `З телефона після запуску Vault: ${status.added}, останнє ${fmtDateTime(status.lastAddedAt)}`
    : 'Поки Vault запущений, усе з чату з’являється тут за кілька секунд'
  return (
    <>
      <SettingsRow label="Приймати повідомлення з Telegram" hint={hint}>
        {(id) => (
          <>
            <Badge variant={badge.variant}>{badge.label}</Badge>
            <Switch
              id={id}
              checked={status.enabled}
              onCheckedChange={(enabled) => setEnabled.mutate({ enabled })}
            />
          </>
        )}
      </SettingsRow>
      <SettingsRow
        label="Чат прив’язано"
        hint="Бот приймає повідомлення лише з вашого чату, інших він ігнорує"
      >
        <Confirm
          title="Відв’язати чат?"
          description="Бот перестане приймати повідомлення, доки ви не прив’яжете чат знову новим кодом."
          confirmLabel="Відв’язати"
          tone="default"
          onConfirm={() => unpair.mutate(undefined)}
        >
          <Button size="sm" variant="soft" disabled={unpair.isPending}>
            Відв’язати
          </Button>
        </Confirm>
      </SettingsRow>
    </>
  )
}
