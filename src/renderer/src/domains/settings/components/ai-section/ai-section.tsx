import type { ReactElement } from 'react'
import { ExternalLink } from 'lucide-react'
import {
  AI_PRESET_GROUPS,
  AI_PRESETS,
  aiPreset,
  presetNote,
  type AiConfigPatch,
  type AiPresetId
} from '@shared/domain/ai'
import { useApi, useApiMutation } from '@/api/query'
import { fmtNumber, plural } from '@/lib/format/format'
import { openUrl } from '@/lib/platform/open-url'
import { Button } from '@/components/ui/button'
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectTrigger,
  SelectValue
} from '@/components/ui/select'
import { Switch } from '@/components/ui/switch'
import { NumberInput } from '@/components/common/form/number-input'
import { ProgressLine } from '@/components/common/data/progress-line'
import { AiModelPicker } from '../ai-model-picker'
import { SettingsRow, SettingsSection } from '@/components/common/form/settings-section'
import { AiAddressRow } from '../ai-address-row'
import { AiKeyField } from '../ai-key-field'
import { AiTestButton } from '../ai-test-button'
import { AiPriceRow } from '../ai-price-row'
import { AiMonthCost } from '../ai-month-cost'
import { AI_LIMITS, AI_RANGES, modelHint } from '../../model/ai-section'

/**
 * Settings → «Штучний інтелект»: switch, provider presets with their price and privacy, key (masked once
 * saved), model, its price per 1M tokens, daily limit, today's usage, this month's approximate cost, the smart search
 * of the base and a connection check. Off by default.
 */
export function AiSection(): ReactElement | null {
  const { data: status } = useApi('ai', 'status')
  const save = useApiMutation('ai', 'setConfig')
  if (!status) return null
  const { settings, usage } = status
  const preset = aiPreset(settings.preset)
  const set = (patch: AiConfigPatch): void => save.mutate(patch)
  const tokens = usage.inputTokens + usage.outputTokens

  return (
    <SettingsSection
      id="ai"
      title="Штучний інтелект"
      hint="Модель за вашим ключем: чат ШІ (Ctrl+J) і «Запропонувати мітки». Запити йдуть лише з Vault на цьому комп’ютері, ключ зашифровано ключем Windows."
    >
      <SettingsRow
        label="Увімкнути ШІ"
        hint={
          settings.enabled
            ? (status.missing ??
              'Чат — кнопка «ШІ» вгорі або Ctrl+J; «Запропонувати мітки» — у записах у режимі «Редагувати»')
            : 'Вимкнено — нічого нікуди не надсилається'
        }
      >
        {(id) => (
          <Switch
            id={id}
            checked={settings.enabled}
            onCheckedChange={(enabled) => set({ enabled })}
          />
        )}
      </SettingsRow>

      <SettingsRow label="Провайдер" hint={presetNote(preset)}>
        {(id) => (
          <Select value={settings.preset} onValueChange={(v) => set({ preset: v as AiPresetId })}>
            <SelectTrigger id={id} className="w-72 bg-card" aria-label="Провайдер">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {AI_PRESET_GROUPS.map((g) => (
                <SelectGroup key={g.id}>
                  <SelectLabel>{g.label}</SelectLabel>
                  {AI_PRESETS.filter((p) => p.group === g.id).map((p) => (
                    <SelectItem key={p.id} value={p.id}>
                      {p.name}
                    </SelectItem>
                  ))}
                </SelectGroup>
              ))}
            </SelectContent>
          </Select>
        )}
      </SettingsRow>

      {preset.id === 'custom' && (
        <AiAddressRow
          key={settings.baseUrl}
          value={settings.baseUrl}
          onSave={(baseUrl) => set({ baseUrl })}
        />
      )}

      {preset.local && preset.keyUrl && (
        <SettingsRow
          label={`${preset.short} має бути запущено`}
          hint="Ключ не потрібен, ліміти задаєте ви"
        >
          <Button size="sm" variant="soft" onClick={() => void openUrl(preset.keyUrl!)}>
            <ExternalLink /> Завантажити {preset.short}
          </Button>
        </SettingsRow>
      )}

      {(preset.needsKey || preset.id === 'custom') && (
        <AiKeyField key={preset.id} status={status} preset={preset} />
      )}

      <SettingsRow label="Модель" hint={modelHint(preset)}>
        {(id) => (
          <AiModelPicker
            key={preset.id}
            id={id}
            preset={preset}
            value={settings.model}
            canList={!status.missing}
            maxLength={AI_LIMITS.model}
            onChange={(model) => model !== settings.model && set({ model })}
          />
        )}
      </SettingsRow>

      {!status.price.free && (
        <AiPriceRow price={status.price} onChange={(price) => set({ price })} />
      )}

      <SettingsRow
        label="Ліміт запитів на день"
        hint="Захищає від зайвих витрат: далі запити чекають до завтра"
      >
        {(id) => (
          <NumberInput
            id={id}
            integer
            min={AI_RANGES.dailyLimit?.min}
            max={AI_RANGES.dailyLimit?.max}
            value={settings.dailyLimit}
            onChange={(v) => v !== null && v !== settings.dailyLimit && set({ dailyLimit: v })}
            className="w-24"
          />
        )}
      </SettingsRow>

      <ProgressLine
        continuous
        value={usage.requests}
        total={usage.limit}
        label={`Використано сьогодні: ${fmtNumber(usage.requests)} з ${fmtNumber(usage.limit)} ${plural(usage.limit, ['запиту', 'запитів', 'запитів'])}${tokens ? ` · ${fmtNumber(tokens)} ${plural(tokens, ['токен', 'токени', 'токенів'])}` : ''}`}
        className="px-1 pt-1"
      />

      <AiMonthCost status={status} />

      <SettingsRow
        label="Розумний пошук по базі"
        hint="«Шукати в моїй базі» спершу просить ШІ підібрати до запитання синоніми й інші форми слів: іде лише текст запитання, +1 запит до ліміту"
      >
        {(id) => (
          <Switch
            id={id}
            checked={settings.smartSearch}
            onCheckedChange={(smartSearch) => set({ smartSearch })}
          />
        )}
      </SettingsRow>

      <AiTestButton
        key={`${preset.id}:${settings.baseUrl}:${settings.model}`}
        local={status.local}
      />
    </SettingsSection>
  )
}
