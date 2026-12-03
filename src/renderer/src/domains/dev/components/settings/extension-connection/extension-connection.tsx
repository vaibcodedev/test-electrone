import type { ReactElement } from 'react'
import type { CaptureInfo } from '@shared/domain/dev'
import { useApiMutation } from '@/api/query'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Confirm } from '@/components/common/feedback/confirm'
import { SettingsRow } from '@/components/common/form/settings-section'
import { clientLine } from '../../../model/extension'

/** Paired extensions and «Відключити» (a new key: every extension holding the old one stops saving). */
export function ExtensionConnection({ info }: { info: CaptureInfo }): ReactElement {
  const regenerate = useApiMutation('capture', 'regenerateKey', {
    successMessage: 'Розширення відключено: ключ змінено'
  })
  if (!info.clients.length)
    return (
      <SettingsRow
        label="Розширення ще не під’єднано"
        hint="У розширенні натисніть «Під’єднати до Vault» і дозвольте доступ у вікні, що з’явиться тут."
      >
        <Badge variant="soft">не під’єднано</Badge>
      </SettingsRow>
    )
  return (
    <SettingsRow
      label={
        info.clients.length === 1 ? 'Під’єднано' : `Під’єднано розширень: ${info.clients.length}`
      }
      hint={
        <span className="flex flex-col">
          {info.clients.map((c) => (
            <span key={c.origin} className="truncate" title={c.origin}>
              {clientLine(c)}
            </span>
          ))}
        </span>
      }
    >
      <Confirm
        title="Відключити розширення?"
        description="Vault створить новий ключ: розширення перестане зберігати, доки ви не під’єднаєте його знову."
        confirmLabel="Відключити"
        tone="default"
        onConfirm={() => regenerate.mutate(undefined)}
      >
        <Button size="sm" variant="soft">
          Відключити
        </Button>
      </Confirm>
    </SettingsRow>
  )
}
