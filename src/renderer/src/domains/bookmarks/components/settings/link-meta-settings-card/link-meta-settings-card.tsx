import type { ReactElement } from 'react'
import { useApi, useApiMutation } from '@/api/query'
import { Switch } from '@/components/ui/switch'
import { SettingsRow, SettingsSection } from '@/components/common/form/settings-section'
import { RefreshIconsButton } from '../refresh-icons-button'

/**
 * «Налаштування → Закладки»: whether a saved link's site is asked for its title, description, favicon and picture.
 * Off — Vault makes no request at all; the bookmark keeps what was typed or what the extension sent.
 */
export function LinkMetaSettingsCard(): ReactElement | null {
  const { data: settings } = useApi('settings', 'get')
  const save = useApiMutation('settings', 'update')
  if (!settings) return null
  return (
    <SettingsSection
      id="bookmarks"
      title="Закладки"
      hint="Для нової закладки Vault сам відкриває сторінку сайту — так само, як браузер, без ваших даних і файлів cookie — і бере з неї назву, опис, значок і картинку. Картинки зберігаються у Vault."
    >
      <SettingsRow
        label="Підтягувати дані сайтів"
        hint="Вимкнено — жодних запитів до сайтів: лише те, що ви ввели або надіслало розширення"
      >
        {(id) => (
          <Switch
            id={id}
            data-fetch-link-meta
            checked={settings.fetchLinkMeta}
            onCheckedChange={(fetchLinkMeta) => save.mutate({ fetchLinkMeta })}
          />
        )}
      </SettingsRow>
      <SettingsRow
        label="Іконки сайтів"
        hint="Закладки без іконки Vault перевіряє сам — до 20 за запуск, кожну не частіше разу на тиждень. Кнопка перевіряє їх зараз."
      >
        <RefreshIconsButton enabled={settings.fetchLinkMeta} />
      </SettingsRow>
    </SettingsSection>
  )
}
