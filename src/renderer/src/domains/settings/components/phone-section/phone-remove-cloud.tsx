import type { ReactElement } from 'react'
import type { PhoneStatus } from '@shared/domain/phone/status'
import { Button } from '@/components/ui/button'
import { Confirm } from '@/components/common/feedback/confirm'
import { SettingsRow } from '@/components/common/form/settings-section'
import { PhoneTokenField } from './phone-token-field'
import { useCloudAction } from './use-cloud-action'

/**
 * «Видалити сховище» (a storage Vault created): the Worker and the database go from Cloudflare together with the copy,
 * then the keys and the token are forgotten. Nothing else on the account is touched.
 */
export function PhoneRemoveCloud({ status }: { status: PhoneStatus }): ReactElement {
  const remove = useCloudAction(status, 'removeCloud', 'Сховище видалено з Cloudflare')
  return (
    <>
      <SettingsRow
        label="Видалити сховище"
        hint="Прибирає з вашого Cloudflare Worker і базу, які створив Vault, разом із копією. Ваш акаунт та інше в ньому лишаються."
      >
        <Confirm
          title="Видалити сховище?"
          description="Worker і база в Cloudflare будуть видалені разом із копією, а ключі й токен — забуті. Телефон перестане бачити дані; щоб знову ним користуватися, налаштуйте сховище заново."
          confirmLabel="Видалити"
          onConfirm={remove.start}
        >
          <Button size="sm" variant="soft" disabled={!!remove.busy || remove.asking}>
            {remove.busy ?? 'Видалити'}
          </Button>
        </Confirm>
      </SettingsRow>
      {remove.asking ? (
        <div className="px-1">
          <PhoneTokenField
            label="Токен Cloudflare для видалення"
            submitLabel="Видалити"
            busy={remove.busy}
            error={remove.error}
            onSubmit={remove.withToken}
            onCancel={remove.cancel}
          />
        </div>
      ) : (
        remove.error && (
          <p role="alert" className="px-1 text-caption text-destructive">
            {remove.error}
          </p>
        )
      )}
    </>
  )
}
