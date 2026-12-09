import { useState, type ReactElement } from 'react'
import type { TelegramStatus } from '@shared/domain/telegram'
import { useApiMutation } from '@/api/query'
import { Button } from '@/components/ui/button'
import { Confirm } from '@/components/common/feedback/confirm'
import { SettingsRow } from '@/components/common/form/settings-section'
import { botName } from '../../model/telegram'
import { TelegramTokenField } from '../telegram-token-field'

/** «Бот @name» with «Замінити токен» (the field opens in place) and «Видалити токен» (stops the bot). */
export function TelegramBotRow({ status }: { status: TelegramStatus }): ReactElement {
  const [replacing, setReplacing] = useState(false)
  const remove = useApiMutation('telegram', 'removeToken', {
    successMessage: 'Токен видалено, бота зупинено'
  })
  if (replacing) return <TelegramTokenField onCancel={() => setReplacing(false)} />
  return (
    <SettingsRow
      label={status.botUsername ? `Бот ${botName(status)}` : 'Токен бота збережено'}
      hint="Токен зашифровано ключем Windows і не показується в інтерфейсі"
    >
      <Button size="sm" variant="soft" onClick={() => setReplacing(true)}>
        Замінити
      </Button>
      <Confirm
        title="Видалити токен?"
        description="Бот зупиниться, а прив’язку чату буде забуто. Повідомлення, які ви надішлете йому потім, у Vault не потраплять."
        confirmLabel="Видалити"
        onConfirm={() => remove.mutate(undefined)}
      >
        <Button size="sm" variant="soft" disabled={remove.isPending}>
          Видалити
        </Button>
      </Confirm>
    </SettingsRow>
  )
}
