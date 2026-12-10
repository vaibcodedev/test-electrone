import type { ReactElement } from 'react'
import { Badge } from '@/components/ui/badge'
import { SettingsRow, SettingsSection } from '@/components/common/form/settings-section'
import { phoneStage } from '../../model/phone'
import { PhoneConnected } from './phone-connected'
import { PhoneSetupField } from './phone-setup-field'
import { usePhoneStatus } from './use-phone-status'

/**
 * Settings → Телефон (a registry card): an end-to-end encrypted copy of chosen sections on the person's own
 * Cloudflare Worker, for viewing on the phone while the computer is off. Steps: the setup code → publishing with
 * the code for the phone (QR / text) → «Від’єднати».
 */
export function PhoneSection(): ReactElement | null {
  const status = usePhoneStatus()
  if (!status) return null
  const stage = phoneStage(status)
  return (
    <SettingsSection
      id="phone"
      title="Телефон"
      hint="Перегляд нотаток, чек-листів, фінансів та інших розділів на телефоні, навіть коли комп’ютер вимкнено. Vault шифрує копію ще тут: ваше сховище в Cloudflare бачить лише шифр, ключ є тільки в цього комп’ютера й телефона."
    >
      {stage === 'unavailable' && (
        <SettingsRow label="Недоступно" hint={status.unavailable ?? undefined}>
          <Badge variant="soft">вимкнено</Badge>
        </SettingsRow>
      )}
      {stage === 'setup' && <PhoneSetupField />}
      {stage === 'connected' && <PhoneConnected status={status} />}
      {status.error && stage !== 'unavailable' && (
        <p role="status" className="px-1 text-caption text-destructive">
          {status.error}
        </p>
      )}
    </SettingsSection>
  )
}
