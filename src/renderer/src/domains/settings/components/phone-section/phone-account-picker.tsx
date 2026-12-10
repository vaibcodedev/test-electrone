import { useId, useState, type ReactElement } from 'react'
import type { PhoneCloudAccount } from '@shared/domain/phone/cloud'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group'
import { Spinner } from '@/components/ui/spinner'
import { Field } from '@/components/common/form/field'

/** The token sees several Cloudflare accounts: which one gets the storage. */
export function PhoneAccountPicker({
  accounts,
  busy,
  error,
  onPick,
  onCancel
}: {
  accounts: PhoneCloudAccount[]
  busy: string | null
  error: string | null
  onPick: (accountId: string) => void
  onCancel: () => void
}): ReactElement {
  const id = useId()
  const [picked, setPicked] = useState(accounts[0]?.id ?? '')
  return (
    <div className="flex flex-col gap-3 px-1">
      <Field
        label="У якому акаунті Cloudflare створити сховище?"
        hint="Токен має доступ до кількох акаунтів. Vault створить у вибраному лише свій Worker і базу — решту не чіпатиме."
        error={error ?? undefined}
      >
        <RadioGroup value={picked} onValueChange={setPicked} disabled={!!busy}>
          {accounts.map((a) => (
            <div key={a.id} className="flex items-center gap-3">
              <RadioGroupItem id={`${id}-${a.id}`} value={a.id} />
              <Label htmlFor={`${id}-${a.id}`} className="text-body text-foreground">
                {a.name}
              </Label>
            </div>
          ))}
        </RadioGroup>
      </Field>
      <div className="flex gap-2">
        <Button variant="lime" disabled={!!busy || !picked} onClick={() => onPick(picked)}>
          {busy && <Spinner data-icon="inline-start" />}
          {busy ?? 'Продовжити'}
        </Button>
        <Button variant="soft" disabled={!!busy} onClick={onCancel}>
          Назад
        </Button>
      </div>
    </div>
  )
}
