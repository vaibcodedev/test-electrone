import type { ReactElement } from 'react'
import { useApi, useApiMutation } from '@/api/query'
import { Badge } from '@/components/ui/badge'
import { Switch } from '@/components/ui/switch'
import { SettingsRow, SettingsSection } from '@/components/common/form/settings-section'
import { ExtensionConnection } from '../extension-connection'
import { ExtensionInstall } from '../extension-install'
import { ExtensionManualKey } from '../extension-manual-key'

/** Settings → Chrome extension bridge: on/off, pairing, installing, the manual key. */
export function ExtensionSettingsCard(): ReactElement | null {
  const { data: settings } = useApi('settings', 'get')
  const { data: info } = useApi('capture', 'info')
  const save = useApiMutation('settings', 'update')
  if (!settings) return null
  return (
    <SettingsSection
      id="extension"
      title="Розширення для Chrome"
      hint="Зберігайте сайти, код, дизайни, бібліотеки й вакансії однією кнопкою — з посиланням і скриншотом. Зв’язок лише локальний (127.0.0.1), доступ — тільки після вашого дозволу тут."
    >
      {/* Labelled switch: a click on the title toggles it, and a screen reader names it. */}
      <SettingsRow
        label="Приймати дані з розширення"
        hint={`Порт ${info?.port ?? settings.capturePort}`}
      >
        {(id) => (
          <>
            {info && (
              <Badge variant={info.running ? 'success' : 'soft'}>
                {info.running ? 'приймає' : settings.captureEnabled ? 'не запущено' : 'вимкнено'}
              </Badge>
            )}
            <Switch
              id={id}
              checked={settings.captureEnabled}
              onCheckedChange={(captureEnabled) => save.mutate({ captureEnabled })}
            />
          </>
        )}
      </SettingsRow>
      {info && (
        <>
          <ExtensionConnection info={info} />
          <ExtensionInstall info={info} />
          <ExtensionManualKey info={info} />
        </>
      )}
    </SettingsSection>
  )
}
