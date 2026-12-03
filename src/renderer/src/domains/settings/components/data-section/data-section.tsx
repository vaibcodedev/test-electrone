import type { ReactElement } from 'react'
import { FolderOpen } from 'lucide-react'
import type { AppInfo } from '@shared/domain/system'
import { api } from '@/api/client'
import { fmtBytes } from '@/lib/format/format'
import { Button } from '@/components/ui/button'
import { SettingsRow, SettingsSection } from '@/components/common/form/settings-section'

/** «Дані»: where the base and files are, and the error log. */
export function DataSection({ info }: { info: AppInfo | undefined }): ReactElement {
  return (
    <SettingsSection
      id="data"
      title="Дані"
      hint="База й файли лежать в одній папці. У базі зберігаються лише шляхи до картинок."
    >
      {info && (
        <SettingsRow
          label="Папка з даними"
          hint={`${info.dataDir} · база ${fmtBytes(info.dbSizeBytes)}`}
        >
          <Button variant="soft" size="sm" onClick={() => api.settings.openDataDir()}>
            <FolderOpen /> Відкрити папку
          </Button>
        </SettingsRow>
      )}
      {info && (
        <SettingsRow label="Журнал помилок" hint={info.logFile}>
          <Button variant="soft" size="sm" onClick={() => api.settings.openLogs()}>
            <FolderOpen /> Відкрити журнал
          </Button>
        </SettingsRow>
      )}
    </SettingsSection>
  )
}
