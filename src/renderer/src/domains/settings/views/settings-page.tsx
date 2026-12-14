import type { ReactElement } from 'react'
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
import { Skeleton } from '@/components/ui/skeleton'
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
import { DomainSettingsCards } from '../components/domain-settings-cards'
import { LoadError } from '@/components/common/feedback/load-error'
import { useDelayedData, useDelayedSkeleton } from '@/hooks/ui/use-skeleton'

export function SettingsPage(): ReactElement {
  const { data: settings, isError, refetch } = useApi('settings', 'get')
  const info = useDelayedData(useApi('settings', 'info').data)
  const save = useApiMutation('settings', 'update')
  const skeleton = useDelayedSkeleton(!settings)

  if (!settings && isError)
    return <LoadError title="Не вдалося завантажити налаштування" onRetry={() => void refetch()} />
  if (skeleton || !settings) return <PageSkeleton kind="form" />
  const set = (patch: Partial<Settings>): void => save.mutate(patch)

  return (
    <Page>
      <PageHeader
        title="Налаштування"
        // The line is there from the first frame: the version arriving a moment later no longer pushes the page down.
        subtitle={
          info ? (
            `Vault ${info.version}${isSandbox ? ' · тестовий режим' : ''}`
          ) : (
            <Skeleton inline className="h-3.5 w-40 rounded-full" />
          )
        }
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
          {/* Cards of other domains (GitHub, the browser extension); also scrolls to the /settings#anchor. */}
          <DomainSettingsCards />

          <UpdatesSection settings={settings} set={set} />
        </div>
      </PageBody>
    </Page>
  )
}
