import type { ReactElement } from 'react'
import { FolderOpen } from 'lucide-react'
import { toast } from 'sonner'
import type { CaptureInfo } from '@shared/domain/dev'
import { useApiMutation } from '@/api/query'
import { IconAction } from '@/components/common/actions/icon-action'
import { Button } from '@/components/ui/button'
import { SettingsRow } from '@/components/common/form/settings-section'
import { INSTALL_STEPS } from '../../../model/extension'

/** «Встановити розширення»: a fresh folder, its path on the clipboard, Chrome on chrome://extensions. */
export function ExtensionInstall({ info }: { info: CaptureInfo }): ReactElement {
  const install = useApiMutation('capture', 'installExtension', {
    onSuccess: ({ browserOpened }) => {
      if (browserOpened) toast.success('Шлях скопійовано, Chrome відкрито на сторінці розширень')
      else
        toast.info('Шлях скопійовано', {
          description: 'Chrome не знайдено — відкрийте в ньому chrome://extensions вручну.'
        })
    }
  })
  const openDir = useApiMutation('capture', 'openExtensionDir')
  return (
    <>
      <SettingsRow
        label="Встановити в Chrome"
        hint={
          info.extensionVersion
            ? `Версія ${info.extensionVersion} · оновлюється сама разом із Vault`
            : 'Оновлюється сама разом із Vault'
        }
      >
        <IconAction label="Відкрити папку розширення" onClick={() => openDir.mutate(undefined)}>
          <FolderOpen />
        </IconAction>
        <Button
          size="sm"
          variant="soft"
          disabled={install.isPending}
          onClick={() => install.mutate(undefined)}
        >
          Встановити розширення
        </Button>
      </SettingsRow>
      <p className="px-1 text-caption text-muted-foreground">
        Кнопка скопіює шлях до папки розширення й відкриє chrome://extensions. Далі:
      </p>
      <ol className="flex list-decimal flex-col gap-1 pl-6 text-caption text-muted-foreground">
        {INSTALL_STEPS.map((s) => (
          <li key={s}>{s}</li>
        ))}
      </ol>
    </>
  )
}
