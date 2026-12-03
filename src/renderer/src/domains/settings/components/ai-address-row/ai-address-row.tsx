import { useState, type ReactElement } from 'react'
import { Input } from '@/components/ui/input'
import { SettingsRow } from '@/components/common/form/settings-section'
import { AI_LIMITS, URL_PATTERN } from '../../model/ai-section'

/** «Своя адреса»: saved on blur / Enter, and only a real http(s) address (half-typed text is not sent). */
export function AiAddressRow({
  value,
  onSave
}: {
  value: string
  onSave: (next: string) => void
}): ReactElement {
  const [draft, setDraft] = useState(value)
  const [invalid, setInvalid] = useState(false)
  const commit = (): void => {
    const next = draft.trim()
    if (next && !URL_PATTERN.test(next)) return setInvalid(true)
    setInvalid(false)
    if (next !== value) onSave(next)
  }
  return (
    <SettingsRow
      label="Адреса сервісу"
      hint={
        invalid
          ? 'Адреса має починатися з http:// або https://'
          : 'OpenAI-сумісна, до /v1 включно: Vault допише /chat/completions'
      }
    >
      {(id) => (
        <Input
          id={id}
          value={draft}
          onChange={(e) => {
            setDraft(e.target.value)
            setInvalid(false)
          }}
          onBlur={commit}
          onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
          aria-invalid={invalid || undefined}
          placeholder="Напр.: http://localhost:8080/v1"
          maxLength={AI_LIMITS.baseUrl}
          className="w-72"
        />
      )}
    </SettingsRow>
  )
}
