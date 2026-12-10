import { useId, useRef, useState, type ReactElement } from 'react'
import { KeyRound } from 'lucide-react'
import { CLOUDFLARE_TOKEN_RE } from '@shared/domain/phone/cloud'
import { Button } from '@/components/ui/button'
import { InputGroup, InputGroupAddon, InputGroupInput } from '@/components/ui/input-group'
import { Spinner } from '@/components/ui/spinner'
import { Field } from '@/components/common/form/field'
import { TOKEN_MAX } from '../../model/phone'

/**
 * The Cloudflare API token: pasted, sent once to main and cleared from the field — the renderer never keeps it.
 * `busy` — the label of the step main is on («Створюю базу…»).
 */
export function PhoneTokenField({
  label = 'Токен Cloudflare',
  submitLabel,
  busy,
  error,
  disabled,
  onSubmit,
  onCancel
}: {
  label?: string
  submitLabel: string
  busy: string | null
  /** From main (shown under the field) or null. */
  error: string | null
  disabled?: boolean
  onSubmit: (token: string) => void
  onCancel?: () => void
}): ReactElement {
  const id = useId()
  const [token, setToken] = useState('')
  const [local, setLocal] = useState<string | null>(null)
  const inputRef = useRef<HTMLInputElement>(null)
  const shown = local ?? error
  const submit = (): void => {
    if (busy || disabled) return
    const value = token.trim()
    if (!CLOUDFLARE_TOKEN_RE.test(value)) {
      setLocal(
        value ? 'Це не схоже на токен Cloudflare — скопіюйте його повністю' : 'Вставте токен'
      )
      inputRef.current?.focus()
      return
    }
    setLocal(null)
    // Gone from the page as soon as it is sent.
    setToken('')
    onSubmit(value)
  }
  return (
    <Field
      label={label}
      htmlFor={id}
      hint="Зберігається лише на цьому комп’ютері, зашифрованим ключем Windows. Потрібен, щоб Vault сам оновлював і за потреби видаляв сховище."
      error={shown ?? undefined}
    >
      <div className="flex items-center gap-2">
        <InputGroup className="h-9 flex-1 bg-card">
          <InputGroupAddon>
            <KeyRound />
          </InputGroupAddon>
          <InputGroupInput
            id={id}
            ref={inputRef}
            type="password"
            autoComplete="off"
            spellCheck={false}
            className="font-mono"
            value={token}
            maxLength={TOKEN_MAX}
            aria-invalid={!!shown || undefined}
            aria-describedby={shown ? `${id}-error` : `${id}-hint`}
            placeholder="Вставте токен"
            disabled={!!busy || disabled}
            onChange={(e) => {
              setToken(e.target.value)
              setLocal(null)
            }}
            onKeyDown={(e) => e.key === 'Enter' && submit()}
          />
        </InputGroup>
        <Button variant="lime" disabled={!!busy || disabled} onClick={submit}>
          {busy && <Spinner data-icon="inline-start" />}
          {busy ?? submitLabel}
        </Button>
        {onCancel && (
          <Button variant="soft" disabled={!!busy} onClick={onCancel}>
            Скасувати
          </Button>
        )}
      </div>
    </Field>
  )
}
