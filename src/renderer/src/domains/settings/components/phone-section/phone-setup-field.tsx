import { useRef, useState, type ReactElement } from 'react'
import { Copy, KeyRound } from 'lucide-react'
import { useApiMutation } from '@/api/query'
import { Button } from '@/components/ui/button'
import { InputGroup, InputGroupAddon, InputGroupInput } from '@/components/ui/input-group'
import { Field } from '@/components/common/form/field'
import { copyText } from '@/components/common/actions/copy-text'
import { SETUP_CODE_MAX, SETUP_COMMAND } from '../../model/phone'

/**
 * Step one: the person runs `npm run phone:setup` once (their own free Cloudflare account) and pastes the code it
 * prints. Vault checks it with the Worker before saving. `onCancel` — replacing a saved address.
 */
export function PhoneSetupField({ onCancel }: { onCancel?: () => void }): ReactElement {
  const [code, setCode] = useState('')
  const [error, setError] = useState<string | null>(null)
  const inputRef = useRef<HTMLInputElement>(null)
  const connect = useApiMutation('phone', 'connect', {
    // The reason is shown under the field, not in a toast.
    silent: true,
    successMessage: 'Сховище підключено — тепер покажіть код телефону',
    onSuccess: () => {
      setCode('')
      setError(null)
      onCancel?.()
    },
    onError: (e) => setError(e.message)
  })
  const submit = (): void => {
    if (connect.isPending) return
    const value = code.trim()
    if (!value) {
      setError('Вставте код налаштування')
      inputRef.current?.focus()
      return
    }
    connect.mutate({ code: value })
  }
  return (
    <div className="flex flex-col gap-2 px-1">
      <ol className="flex list-decimal flex-col gap-1 pl-5 text-caption text-muted-foreground">
        <li>
          У папці Vault виконайте{' '}
          <Button
            variant="link"
            className="font-mono text-caption"
            onClick={() => void copyText(SETUP_COMMAND, 'Команду скопійовано')}
          >
            {SETUP_COMMAND} <Copy data-icon="inline-end" />
          </Button>{' '}
          — увійдіть у свій безкоштовний акаунт Cloudflare, решту скрипт зробить сам.
        </li>
        <li>Скопіюйте код VAULT-SETUP-1.…, який він надрукує наприкінці, і вставте сюди.</li>
      </ol>
      <Field
        label="Код налаштування"
        htmlFor="phone-setup-code"
        hint="Дає Vault право записувати у ваше сховище. Зберігається зашифрованим ключем Windows лише на цьому комп’ютері."
        error={error ?? undefined}
      >
        <div className="flex items-center gap-2">
          <InputGroup className="h-9 flex-1 bg-card">
            <InputGroupAddon>
              <KeyRound />
            </InputGroupAddon>
            <InputGroupInput
              id="phone-setup-code"
              ref={inputRef}
              type="password"
              autoComplete="off"
              spellCheck={false}
              className="font-mono"
              value={code}
              maxLength={SETUP_CODE_MAX}
              aria-invalid={!!error || undefined}
              aria-describedby={error ? 'phone-setup-code-error' : 'phone-setup-code-hint'}
              placeholder="VAULT-SETUP-1.…"
              onChange={(e) => {
                setCode(e.target.value)
                setError(null)
              }}
              onKeyDown={(e) => e.key === 'Enter' && submit()}
            />
          </InputGroup>
          <Button variant="subtle" disabled={connect.isPending} onClick={submit}>
            {connect.isPending ? 'Перевіряю…' : 'Підключити'}
          </Button>
          {onCancel && (
            <Button variant="soft" onClick={onCancel}>
              Скасувати
            </Button>
          )}
        </div>
      </Field>
    </div>
  )
}
