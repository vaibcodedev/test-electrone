import { useRef, useState, type ReactElement } from 'react'
import { ExternalLink, KeyRound } from 'lucide-react'
import type { AiPreset, AiStatus } from '@shared/domain/ai'
import { useApiMutation } from '@/api/query'
import { openUrl } from '@/lib/platform/open-url'
import { Button } from '@/components/ui/button'
import { InputGroup, InputGroupAddon, InputGroupInput } from '@/components/ui/input-group'
import { Confirm } from '@/components/common/feedback/confirm'
import { Field } from '@/components/common/form/field'
import { SettingsRow } from '@/components/common/form/settings-section'
import { KEY_MAX, hostOf } from '../../model/ai-section'

/** The key: a password field until saved, then «Ключ збережено ••••1a2b» with «Замінити» and «Видалити». */
export function AiKeyField({
  status,
  preset
}: {
  status: AiStatus
  preset: AiPreset
}): ReactElement {
  const [replacing, setReplacing] = useState(false)
  const [key, setKey] = useState('')
  const [empty, setEmpty] = useState(false)
  const inputRef = useRef<HTMLInputElement>(null)
  const save = useApiMutation('ai', 'setKey', {
    successMessage: 'Ключ збережено',
    onSuccess: () => {
      setKey('')
      setReplacing(false)
    }
  })
  const clear = useApiMutation('ai', 'clearKey', { successMessage: 'Ключ видалено' })

  if (status.keyHint !== null && !replacing)
    return (
      <SettingsRow
        label={`Ключ збережено${status.keyHint ? ` ••••${status.keyHint}` : ''}`}
        hint="Зашифровано ключем Windows і не показується в інтерфейсі"
      >
        <Button size="sm" variant="soft" onClick={() => setReplacing(true)}>
          Замінити
        </Button>
        <Confirm
          title="Видалити ключ?"
          description={`Запити до ${preset.short} не працюватимуть, доки ви не додасте новий ключ. Відновити не можна.`}
          confirmLabel="Видалити"
          onConfirm={() => clear.mutate(undefined)}
        >
          <Button size="sm" variant="soft" disabled={clear.isPending}>
            Видалити
          </Button>
        </Confirm>
      </SettingsRow>
    )

  const submit = (): void => {
    if (save.isPending) return
    if (!key.trim()) {
      setEmpty(true)
      inputRef.current?.focus()
      return
    }
    save.mutate({ key: key.trim() })
  }
  return (
    <div className="flex flex-col gap-1 px-1">
      <Field
        label={preset.needsKey ? `Ключ ${preset.short}` : 'Ключ (якщо сервіс його просить)'}
        htmlFor="ai-key"
        hint="Зберігається зашифрованим ключем Windows і йде лише до вибраного провайдера."
        error={empty ? 'Вставте ключ' : undefined}
      >
        <div className="flex items-center gap-2">
          <InputGroup className="h-9 flex-1 bg-card">
            <InputGroupAddon>
              <KeyRound />
            </InputGroupAddon>
            <InputGroupInput
              id="ai-key"
              ref={inputRef}
              type="password"
              autoComplete="off"
              value={key}
              maxLength={KEY_MAX}
              aria-invalid={empty || undefined}
              aria-describedby={empty ? 'ai-key-error' : 'ai-key-hint'}
              placeholder="Вставте ключ"
              onChange={(e) => {
                setKey(e.target.value)
                setEmpty(false)
              }}
              onKeyDown={(e) => e.key === 'Enter' && submit()}
            />
          </InputGroup>
          <Button variant="subtle" disabled={save.isPending} onClick={submit}>
            Зберегти
          </Button>
          {replacing && (
            <Button variant="soft" onClick={() => setReplacing(false)}>
              Скасувати
            </Button>
          )}
        </div>
      </Field>
      {preset.keyUrl && (
        <Button
          variant="link"
          className="self-start text-caption"
          onClick={() => void openUrl(preset.keyUrl!)}
        >
          <ExternalLink /> Отримати ключ на {hostOf(preset.keyUrl)}
        </Button>
      )}
    </div>
  )
}
