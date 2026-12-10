import type { ReactElement } from 'react'
import type { PhoneStatus } from '@shared/domain/phone/status'
import { Button } from '@/components/ui/button'
import { Spinner } from '@/components/ui/spinner'
import { SettingsRow } from '@/components/common/form/settings-section'
import { PhoneTokenField } from './phone-token-field'
import { useCloudAction } from './use-cloud-action'

/**
 * This Vault ships a newer Worker or phone app than the one in Cloudflare: «Оновити сховище» uploads it (keys, data
 * and the paired phone stay). Without a saved token it asks for one in place. `onUrlChanged` — the workers.dev
 * subdomain was renamed in Cloudflare: the phone needs the new code.
 */
export function PhoneUpdateRow({
  status,
  onUrlChanged
}: {
  status: PhoneStatus
  onUrlChanged: () => void
}): ReactElement {
  const update = useCloudAction(status, 'updateCloud', 'Сховище оновлено', (next, before) => {
    if (before && next.url !== before) onUrlChanged()
  })
  return (
    <>
      <SettingsRow
        label="Є оновлення сховища"
        hint="Нова версія застосунку для телефона й Worker. Ключі, дані й підключений телефон лишаться — телефон підхопить оновлення сам."
      >
        <Button
          size="sm"
          variant="subtle"
          disabled={!!update.busy || update.asking}
          onClick={update.start}
        >
          {update.busy && <Spinner data-icon="inline-start" />}
          {update.busy ?? 'Оновити сховище'}
        </Button>
      </SettingsRow>
      {update.asking ? (
        <div className="px-1">
          <PhoneTokenField
            label="Токен Cloudflare для оновлення"
            submitLabel="Оновити"
            busy={update.busy}
            error={update.error}
            onSubmit={update.withToken}
            onCancel={update.cancel}
          />
        </div>
      ) : (
        update.error && (
          <p role="alert" className="px-1 text-caption text-destructive">
            {update.error}
          </p>
        )
      )}
    </>
  )
}
