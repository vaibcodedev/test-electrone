import type { ReactElement } from 'react'
import type { Settings } from '@shared/domain/system'
import { isSandbox } from '@/lib/platform/profile'
import { Input } from '@/components/ui/input'
import { Switch } from '@/components/ui/switch'
import { SettingsRow, SettingsSection } from '@/components/common/form/settings-section'
import { ShortcutInput } from '../shortcut-input'
import { DEFAULT_FINANCE_REMINDER, DEFAULT_REMINDER } from '../../model/settings'

type ReminderKey = 'jobReminderTime' | 'financeReminderTime'

/** The time of a reminder that is on: saved when the field is left, not on every digit. */
function ReminderTimeRow({
  label,
  field,
  value,
  set
}: {
  label: string
  field: ReminderKey
  value: string
  set: (patch: Partial<Settings>) => void
}): ReactElement {
  return (
    <SettingsRow label={label}>
      {(id) => (
        <Input
          id={id}
          key={value}
          type="time"
          defaultValue={value}
          onBlur={(e) => e.target.value !== value && set({ [field]: e.target.value })}
          className="w-auto"
        />
      )}
    </SettingsRow>
  )
}

/** «Система»: the global shortcut, start with Windows, the tray and the reminders. */
export function SystemSection({
  settings,
  set
}: {
  settings: Pick<
    Settings,
    | 'quickAddShortcut'
    | 'launchAtLogin'
    | 'startHidden'
    | 'closeToTray'
    | 'jobReminderTime'
    | 'financeReminderTime'
  >
  set: (patch: Partial<Settings>) => void
}): ReactElement {
  return (
    <SettingsSection
      id="system"
      title="Система"
      hint="Vault живе в треї й ловить швидкі думки з будь-якого вікна."
    >
      <SettingsRow
        label="Швидке додавання"
        hint="Глобальна комбінація клавіш, працює навіть коли вікно згорнуте"
      >
        <ShortcutInput
          label="Швидке додавання"
          value={settings.quickAddShortcut}
          onChange={(quickAddShortcut) => set({ quickAddShortcut })}
        />
      </SettingsRow>
      <SettingsRow
        label="Запускати разом із Windows"
        hint={
          isSandbox
            ? 'У тестовому режимі вимкнено: автозапуск спільний з основним Vault'
            : 'Працює у встановленій версії'
        }
      >
        {(id) => (
          <Switch
            id={id}
            // One login item per OS, owned by the real Vault: the test one never changes it.
            checked={isSandbox ? false : settings.launchAtLogin}
            disabled={isSandbox}
            onCheckedChange={(launchAtLogin) => set({ launchAtLogin })}
          />
        )}
      </SettingsRow>
      <SettingsRow
        label="Запускати згорнутим у трей"
        hint="Під час автозапуску вікно не відкривається"
      >
        {(id) => (
          <Switch
            id={id}
            checked={settings.startHidden}
            onCheckedChange={(startHidden) => set({ startHidden })}
          />
        )}
      </SettingsRow>
      <SettingsRow
        label="Закриття вікна згортає в трей"
        hint="Вийти повністю — через меню іконки в треї"
      >
        {(id) => (
          <Switch
            id={id}
            checked={settings.closeToTray}
            onCheckedChange={(closeToTray) => set({ closeToTray })}
          />
        )}
      </SettingsRow>
      <SettingsRow
        label="Вечірнє нагадування про сайти вакансій"
        hint="Якщо сьогодні не позначено сайти"
      >
        {(id) => (
          <Switch
            id={id}
            checked={!!settings.jobReminderTime}
            onCheckedChange={(on) => set({ jobReminderTime: on ? DEFAULT_REMINDER : '' })}
          />
        )}
      </SettingsRow>
      {settings.jobReminderTime && (
        <ReminderTimeRow
          label="Час нагадування"
          field="jobReminderTime"
          value={settings.jobReminderTime}
          set={set}
        />
      )}
      <SettingsRow
        label="Ранкове нагадування про фінанси"
        hint="Платіж чи термін боргу сьогодні; в останні 3 дні місяця — плани, на які ще не відкладено. Без назв і сум"
      >
        {(id) => (
          <Switch
            id={id}
            checked={!!settings.financeReminderTime}
            onCheckedChange={(on) =>
              set({ financeReminderTime: on ? DEFAULT_FINANCE_REMINDER : '' })
            }
          />
        )}
      </SettingsRow>
      {settings.financeReminderTime && (
        <ReminderTimeRow
          label="Час нагадування про фінанси"
          field="financeReminderTime"
          value={settings.financeReminderTime}
          set={set}
        />
      )}
    </SettingsSection>
  )
}
