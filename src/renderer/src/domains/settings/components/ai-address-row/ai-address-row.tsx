import { useState, type ReactElement } from 'react'
import { Input } from '@/components/ui/input'
import { SettingsRow } from '@/components/common/form/settings-section'
import { insecureAiAddress, INSECURE_AI_ADDRESS } from '@shared/domain/ai'
import { AI_LIMITS, URL_PATTERN } from '../../model/ai-section'

/**
 * «Своя адреса»: saved on blur / Enter, and only a real address — https, or http to this computer (half-typed text
 * is not sent). Another address clears the saved key and the consent (main does it).
 */
export function AiAddressRow({
  value,
  onSave
}: {
  value: string
  onSave: (next: string) => void
}): ReactElement {
  const [draft, setDraft] = useState(value)
  const [invalid, setInvalid] = useState<string | null>(null)
  const commit = (): void => {
    const next = draft.trim()
    if (next && !URL_PATTERN.test(next))
      return setInvalid('Адреса має починатися з http:// або https://')
    if (insecureAiAddress(next)) return setInvalid(INSECURE_AI_ADDRESS)
    setInvalid(null)
    if (next !== value) onSave(next)
  }
  return (
    <SettingsRow
      label="Адреса сервісу"
      hint={
        invalid ??
        (value
          ? 'OpenAI-сумісна, до /v1 включно. Нова адреса стирає збережений ключ і згоду'
          : 'OpenAI-сумісна, до /v1 включно: Vault допише /chat/completions')
      }
    >
      {(id) => (
        <Input
          id={id}
          value={draft}
          onChange={(e) => {
            setDraft(e.target.value)
            setInvalid(null)
          }}
          onBlur={commit}
          onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
          aria-invalid={!!invalid || undefined}
          placeholder="Напр.: http://localhost:8080/v1"
          maxLength={AI_LIMITS.baseUrl}
          className="w-72"
        />
      )}
    </SettingsRow>
  )
}
