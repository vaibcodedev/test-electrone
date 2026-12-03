import type { ReactElement } from 'react'
import { useApi, useApiMutation } from '@/api/query'
import { SettingsRow, SettingsSection } from '@/components/common/form/settings-section'
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue
} from '@/components/ui/select'
import { IDLE_LABEL, IDLE_OPTIONS, isIdleMinutes } from '../../model/timer'

/**
 * «Налаштування → Таймер»: after how long without the mouse and keyboard (or with the screen locked, the computer
 * asleep, Vault closed) a running timer asks «Вас не було N хв». A registry card (`settingsCards`).
 */
export function TimerSection(): ReactElement | null {
  const { data: settings } = useApi('settings', 'get')
  const save = useApiMutation('settings', 'update')
  if (!settings) return null
  return (
    <SettingsSection
      id="timer"
      title="Таймер"
      hint="Один таймер на весь Vault: картки, проєкти, прогони чек-листів і локальні проєкти. Ctrl+Shift+T — почати на відкритому записі або зупинити."
    >
      <SettingsRow
        label="Питати «Вас не було…»"
        hint="Коли таймер іде, а вас немає за комп’ютером: можна залишити цей час або відкинути"
      >
        {(id) => (
          <Select
            value={String(settings.timerIdleMinutes)}
            onValueChange={(v) => {
              const minutes = Number(v)
              if (isIdleMinutes(minutes)) save.mutate({ timerIdleMinutes: minutes })
            }}
          >
            <SelectTrigger id={id} className="w-44 bg-card" data-timer-idle>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectGroup>
                {IDLE_OPTIONS.map((m) => (
                  <SelectItem key={m} value={String(m)}>
                    {IDLE_LABEL[m]}
                  </SelectItem>
                ))}
              </SelectGroup>
            </SelectContent>
          </Select>
        )}
      </SettingsRow>
    </SettingsSection>
  )
}
