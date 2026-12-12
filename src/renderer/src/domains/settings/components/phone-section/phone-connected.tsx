import { useState, type ReactElement } from 'react'
import { toast } from 'sonner'
import type { PhoneStatus } from '@shared/domain/phone/status'
import { useApiMutation } from '@/api/query'
import { fmtDateTime } from '@/lib/format/format'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Switch } from '@/components/ui/switch'
import { Confirm } from '@/components/common/feedback/confirm'
import { SettingsRow } from '@/components/common/form/settings-section'
import { inboxLine, phoneBadge, sizeText } from '../../model/phone'
import { PhonePairingDialog } from './phone-pairing-dialog'
import { PhoneSections } from './phone-sections'
import { PhoneCloudSetup } from './phone-cloud-setup'
import { PhoneRemoveCloud } from './phone-remove-cloud'
import { PhoneUpdateRow } from './phone-update-row'

/**
 * Set up: the address (and an update of it), on/off with the state, the last publish, the sections, the code for the
 * phone, disconnect, delete. `pairNow` — just set up: the code for the phone opens by itself.
 */
export function PhoneConnected({
  status,
  pairNow = false,
  onPaired
}: {
  status: PhoneStatus
  pairNow?: boolean
  onPaired?: () => void
}): ReactElement {
  const [replacing, setReplacing] = useState(false)
  const [paired, setPaired] = useState(false)
  const setEnabled = useApiMutation('phone', 'setEnabled')
  const publish = useApiMutation('phone', 'publishNow')
  const takeover = useApiMutation('phone', 'takeover', {
    successMessage: 'Тепер публікує ця копія Vault'
  })
  // Offline the wipe waits: the card says so (status.wipePending), the toast does not claim it is done.
  const disconnect = useApiMutation('phone', 'disconnect', {
    onSuccess: (st) =>
      void toast.success(
        st.wipePending
          ? 'Публікацію зупинено. Копію в сховищі Vault зітре, щойно воно відповість'
          : 'Телефон від’єднано, копію в сховищі стерто'
      )
  })
  // The reason a wipe failed is in the card (status.error), not a toast.
  const forget = useApiMutation('phone', 'forget', {
    successMessage: 'Сховище забуто',
    silent: true
  })
  const badge = phoneBadge(status)
  const last = status.lastPublishedAt
    ? `Востаннє: ${fmtDateTime(status.lastPublishedAt)}${status.lastSize ? `, ${sizeText(status.lastSize)}` : ''}`
    : 'Ще не публікувалося'
  const { cloud } = status
  const fromPhone = inboxLine(status.inbox)
  if (replacing)
    return (
      <PhoneCloudSetup
        status={status}
        onCancel={() => setReplacing(false)}
        onDone={() => {
          setReplacing(false)
          setPaired(true)
        }}
      />
    )
  return (
    <>
      <SettingsRow
        label={cloud.state === 'none' ? 'Сховище (налаштоване вручну)' : 'Сховище'}
        hint={<span className="block truncate font-mono">{status.url}</span>}
      >
        {cloud.state !== 'ready' && (
          <Button size="sm" variant="soft" onClick={() => setReplacing(true)}>
            {cloud.state === 'partial' ? 'Продовжити налаштування' : 'Налаштувати через Cloudflare'}
          </Button>
        )}
      </SettingsRow>
      {cloud.state === 'none' && (
        <p className="px-1 text-caption text-muted-foreground">
          Це сховище Vault не оновлює. Налаштуйте нове через Cloudflare — копію в старому Vault
          зітре сам, а телефон треба буде підключити наново.
        </p>
      )}
      {cloud.state === 'ready' && cloud.updateAvailable && (
        <PhoneUpdateRow status={status} onUrlChanged={() => setPaired(true)} />
      )}
      <SettingsRow
        label="Публікувати для телефона"
        hint="Після змін, під час запуску й закриття Vault; без змін нічого не надсилається"
      >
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
      {status.conflict ? (
        <SettingsRow
          label="Публікує інша копія Vault"
          hint="Перейняти — і ця копія стане єдиною, що публікує; телефон, підключений до іншої, перестане бачити дані."
        >
          <Button
            size="sm"
            variant="subtle"
            disabled={takeover.isPending}
            onClick={() => takeover.mutate(undefined)}
          >
            Перейняти
          </Button>
        </SettingsRow>
      ) : (
        <SettingsRow
          label="Копія для телефона"
          hint={
            fromPhone ? (
              <>
                <span className="block">{last}</span>
                <span className="block">{fromPhone}</span>
              </>
            ) : (
              last
            )
          }
        >
          <Button
            size="sm"
            variant="soft"
            disabled={!status.enabled || publish.isPending || status.state === 'publishing'}
            onClick={() => publish.mutate(undefined)}
          >
            {status.state === 'publishing' ? 'Публікую…' : 'Опублікувати зараз'}
          </Button>
        </SettingsRow>
      )}
      <SettingsRow
        label="Підключити телефон"
        hint="QR-код або текст для застосунку на телефоні: адреса, доступ на читання й ключ шифрування"
      >
        <PhonePairingDialog
          url={status.url}
          openNow={pairNow || paired}
          onOpened={() => {
            setPaired(false)
            onPaired?.()
          }}
        />
      </SettingsRow>
      <PhoneSections sections={status.sections} />
      {status.wipePending && (
        <SettingsRow
          label="Стара копія ще в сховищі"
          hint="Її не вдалося стерти: немає зв’язку. Щойно сховище відповість, Vault сам забере записи, які телефон устиг надіслати, зітре копію й зробить нові ключі — навіть із вимкненою публікацією."
        >
          <Confirm
            title="Забути без стирання?"
            description="Vault забуде адресу й ключі, а копія лишиться в сховищі: її зможе прочитати старий код телефона, доки ви не видалите Worker у панелі Cloudflare."
            confirmLabel="Забути без стирання"
            onConfirm={() => forget.mutate({ force: true })}
          >
            <Button size="sm" variant="soft" disabled={forget.isPending}>
              Забути без стирання
            </Button>
          </Confirm>
        </SettingsRow>
      )}
      <SettingsRow
        label="Від’єднати телефон"
        hint="Стирає копію в сховищі й робить нові ключі — старий код перестає працювати"
      >
        <div className="flex gap-2">
          <Confirm
            title="Від’єднати телефон?"
            description="Копію в сховищі буде стерто, ключі замінено. Щоб знову бачити дані, увімкніть публікацію й відскануйте новий код."
            confirmLabel="Від’єднати"
            tone="default"
            onConfirm={() => disconnect.mutate(undefined)}
          >
            <Button size="sm" variant="soft" disabled={disconnect.isPending}>
              Від’єднати
            </Button>
          </Confirm>
          {cloud.state !== 'ready' && (
            <Confirm
              title="Забути сховище?"
              description="Копію в сховищі буде стерто, а адресу й ключі — забуто. Якщо сховище не відповість, Vault нічого не забуде й скаже про це. Сам Worker у Cloudflare лишиться — його можна видалити в панелі Cloudflare."
              confirmLabel="Забути"
              onConfirm={() => forget.mutate(undefined)}
            >
              <Button size="sm" variant="soft" disabled={forget.isPending}>
                Забути
              </Button>
            </Confirm>
          )}
        </div>
      </SettingsRow>
      {cloud.state === 'ready' && <PhoneRemoveCloud status={status} />}
    </>
  )
}
