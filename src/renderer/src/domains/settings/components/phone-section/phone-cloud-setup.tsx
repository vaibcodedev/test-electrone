import { useState, type ReactElement } from 'react'
import { ExternalLink } from 'lucide-react'
import {
  CLOUDFLARE_SIGNUP_URL,
  CLOUDFLARE_TOKEN_URL,
  type PhoneCloudAccount
} from '@shared/domain/phone/cloud'
import type { PhoneStatus } from '@shared/domain/phone/status'
import { useApiMutation } from '@/api/query'
import { openUrl } from '@/lib/platform/open-url'
import { Button } from '@/components/ui/button'
import { Spinner } from '@/components/ui/spinner'
import { CLOUD_STEP_LABEL } from '../../model/phone'
import { PhoneAccountPicker } from './phone-account-picker'
import { PhoneForgetCloud } from './phone-forget-cloud'
import { PhoneTokenField } from './phone-token-field'

const linkButton = (label: string, url: string): ReactElement => (
  <Button variant="link" className="text-caption" onClick={() => void openUrl(url)}>
    {label} <ExternalLink data-icon="inline-end" />
  </Button>
)

/**
 * «Налаштувати»: a free Cloudflare account, a token from the pre-filled page, paste — Vault does the rest (database,
 * Worker with the phone app, address) and connects. A setup that stopped half-way continues with «Продовжити».
 * `onDone` — connected (the card shows the code for the phone); `onCancel` — setting up a new storage in place of
 * one made by hand.
 */
export function PhoneCloudSetup({
  status,
  onDone,
  onCancel
}: {
  status: PhoneStatus
  onDone?: () => void
  onCancel?: () => void
}): ReactElement {
  const [error, setError] = useState<string | null>(null)
  const [accounts, setAccounts] = useState<PhoneCloudAccount[] | null>(null)
  const setup = useApiMutation('phone', 'setupCloud', {
    // The reason is shown under the field, not in a toast.
    silent: true,
    onSuccess: (r) => {
      setError(null)
      setAccounts(r.accounts)
      if (!r.accounts) onDone?.()
    },
    onError: (e) => setError(e.message)
  })
  const remove = useApiMutation('phone', 'removeCloud', {
    successMessage: 'Сховище прибрано з Cloudflare'
  })
  const forget = useApiMutation('phone', 'forgetCloud', { successMessage: 'Забуто' })
  const { cloud } = status
  const busy = setup.isPending
    ? cloud.step
      ? CLOUD_STEP_LABEL[cloud.step]
      : 'Перевіряю токен…'
    : null
  const partial = cloud.state === 'partial'

  if (accounts)
    return (
      <PhoneAccountPicker
        accounts={accounts}
        busy={busy}
        error={error}
        onPick={(accountId) => setup.mutate({ accountId })}
        onCancel={() => setAccounts(null)}
      />
    )

  return (
    <div className="flex flex-col gap-3 px-1">
      {!cloud.bundled && (
        <p role="status" className="text-caption text-destructive">
          У цій збірці немає застосунку для телефона — виконайте npm run build і перезапустіть
          Vault.
        </p>
      )}
      {cloud.token ? (
        <div className="flex flex-col gap-2">
          <p className="text-caption text-muted-foreground">
            {partial
              ? 'Сховище, яке створив Vault, зараз не підключене: налаштування перервалося або сховище забули. «Продовжити» почне з того кроку, де Vault зупинився, і візьме вже створене в Cloudflare.'
              : 'Токен Cloudflare збережено — налаштувати можна без вставляння.'}
          </p>
          <div className="flex flex-wrap gap-2">
            <Button
              variant="lime"
              disabled={!!busy || !cloud.bundled || remove.isPending}
              onClick={() => setup.mutate(undefined)}
            >
              {busy && <Spinner data-icon="inline-start" />}
              {busy ?? (partial ? 'Продовжити' : 'Налаштувати')}
            </Button>
            {partial && (
              <Button
                variant="soft"
                disabled={!!busy || remove.isPending}
                onClick={() => remove.mutate(undefined)}
              >
                {remove.isPending ? 'Прибираю…' : 'Скасувати й прибрати'}
              </Button>
            )}
            <PhoneForgetCloud
              partial={partial}
              disabled={!!busy || forget.isPending}
              onForget={() => forget.mutate(undefined)}
            />
            {onCancel && (
              <Button variant="soft" disabled={!!busy} onClick={onCancel}>
                Закрити
              </Button>
            )}
          </div>
          {error && (
            <p role="alert" className="text-caption text-destructive">
              {error}
            </p>
          )}
        </div>
      ) : (
        <>
          <ol className="flex list-decimal flex-col gap-1 pl-5 text-caption text-muted-foreground">
            <li>
              Зареєструйтеся в Cloudflare — безкоштовно, картка не потрібна:{' '}
              {linkButton('cloudflare.com', CLOUDFLARE_SIGNUP_URL)}
            </li>
            <li>
              {linkButton('Створіть токен', CLOUDFLARE_TOKEN_URL)} — сторінка відкриється з уже
              вибраними дозволами (Workers Scripts і D1). Натисніть «Continue to summary», потім
              «Create Token» і скопіюйте токен.
            </li>
            <li>
              Вставте його сюди й натисніть «Налаштувати» — Vault сам створить сховище у вашому
              акаунті й підключиться до нього.
            </li>
          </ol>
          <PhoneTokenField
            submitLabel={partial ? 'Продовжити' : 'Налаштувати'}
            busy={busy}
            error={error}
            disabled={!cloud.bundled}
            onSubmit={(token) => setup.mutate({ token })}
            onCancel={onCancel}
          />
          {partial && (
            <div className="flex items-center gap-2">
              <p className="text-caption text-muted-foreground">
                Налаштування сховища не завершилося — вставте токен, щоб продовжити.
              </p>
              <PhoneForgetCloud
                partial
                disabled={forget.isPending}
                onForget={() => forget.mutate(undefined)}
              />
            </div>
          )}
        </>
      )}
    </div>
  )
}
