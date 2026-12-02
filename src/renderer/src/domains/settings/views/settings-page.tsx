import { useEffect, type ReactElement } from 'react'
import { useLocation } from 'react-router'
import {
  finishName,
  tidyName,
  USER_NAME_MAX,
  USER_NAME_RULE,
  type Settings
} from '@shared/domain/system'
import { useApi, useApiMutation } from '@/api/query'
import { Page, PageBody, PageHeader } from '@/components/layouts/page'
import { PageSkeleton } from '@/components/common/feedback/page-skeleton'
import { ExtensionSettingsCard, GithubSettingsCard } from '@/domains/dev/components/settings'
import { SettingsSection } from '@/components/common/form/settings-section'
import { EditableSetting } from '../components/editable-setting'
import { ThemePicker } from '../components/theme-picker'
import { MenuSection } from '../components/menu-section'
import { SystemSection } from '../components/system-section'
import { DataSection } from '../components/data-section'
import { ExportSection } from '../components/export-section'
import { BackupSection } from '../components/backup-section'
import { StorageSection } from '../components/storage-section'
import { UpdatesSection } from '../components/updates-section'
import { SandboxSection } from '../components/sandbox-section'
import { isSandbox } from '@/lib/platform/profile'
import { AiSection } from '../components/ai-section'
import { LoadError } from '@/components/common/feedback/load-error'

export function SettingsPage(): ReactElement {
  const { data: settings, isError, refetch } = useApi('settings', 'get')
  const { data: info } = useApi('settings', 'info')
  const save = useApiMutation('settings', 'update')
  const { hash } = useLocation()

  const loaded = !!settings
  // /settings#backup (links from the guide): jump to that section once it is rendered.
  useEffect(() => {
    if (loaded && hash) document.getElementById(hash.slice(1))?.scrollIntoView({ block: 'start' })
  }, [hash, loaded])

  if (!settings && isError)
    return <LoadError title="Не вдалося завантажити налаштування" onRetry={() => void refetch()} />
  if (!settings) return <PageSkeleton kind="form" />
  const set = (patch: Partial<Settings>): void => save.mutate(patch)

  return (
    <Page>
      <PageHeader
        title="Налаштування"
        subtitle={info ? `Vault ${info.version}${isSandbox ? ' · тестовий режим' : ''}` : undefined}
      />
      <PageBody>
        <div className="flex max-w-4xl flex-col gap-3">
          <SettingsSection id="you" title="Ви">
            <EditableSetting
              label="Як до вас звертатися"
              hint="Ім’я з’явиться в привітанні на головній"
              value={settings.userName}
              emptyText="Не вказано"
              placeholder="Напр.: Олена"
              maxLength={USER_NAME_MAX}
              tooLong={`Скоротіть ім’я до ${USER_NAME_MAX} символів`}
              tidy={tidyName}
              finish={finishName}
              rule={USER_NAME_RULE}
              onSave={(userName) => save.mutateAsync({ userName })}
            />
          </SettingsSection>

          <SettingsSection id="theme" title="Оформлення">
            <ThemePicker value={settings.theme} onChange={(theme) => set({ theme })} />
          </SettingsSection>

          <MenuSection />

          <SystemSection settings={settings} set={set} />

          <DataSection info={info} />

          <StorageSection />

          <BackupSection settings={settings} info={info} set={set} />

          <ExportSection />

          <SandboxSection />

          <AiSection />
          <GithubSettingsCard />
          <ExtensionSettingsCard />

          <UpdatesSection settings={settings} set={set} />
        </div>
      </PageBody>
    </Page>
  )
}
