import type { ReactElement } from 'react'
import { Button } from '@/components/ui/button'
import { Confirm } from '@/components/common/feedback/confirm'

/**
 * «Забути токен» (nothing set up yet) / «Забути без видалення» (a storage Vault created and does not use): the token
 * and that record are forgotten, Cloudflare is not asked — what is left there is deleted in its dashboard.
 */
export function PhoneForgetCloud({
  partial,
  disabled,
  onForget
}: {
  partial: boolean
  disabled: boolean
  onForget: () => void
}): ReactElement {
  if (!partial)
    return (
      <Button variant="soft" disabled={disabled} onClick={onForget}>
        Забути токен
      </Button>
    )
  return (
    <Confirm
      title="Забути без видалення?"
      description="Vault забуде токен і сховище, яке створив у Cloudflare, але нічого там не видалить: Worker і базу vault-phone-… можна прибрати в панелі Cloudflare (Workers & Pages і Storage & Databases › D1)."
      confirmLabel="Забути"
      onConfirm={onForget}
    >
      <Button variant="soft" disabled={disabled}>
        Забути без видалення
      </Button>
    </Confirm>
  )
}
