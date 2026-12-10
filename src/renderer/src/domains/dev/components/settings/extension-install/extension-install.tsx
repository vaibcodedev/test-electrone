import type { ReactElement } from 'react'
import { Copy, FolderOpen } from 'lucide-react'
import { toast } from 'sonner'
import type { CaptureInfo } from '@shared/domain/dev'
import { useApiMutation } from '@/api/query'
import { copyText } from '@/components/common/actions/copy-text'
import { IconAction } from '@/components/common/actions/icon-action'
import { Button } from '@/components/ui/button'
import { SettingsRow } from '@/components/common/form/settings-section'
import { EXTENSIONS_PAGE, INSTALL_STEPS } from '../../../model/extension'

/** «Встановити розширення»: a fresh folder, Chrome, and the two things to paste there — the address and the path. */
export function ExtensionInstall({ info }: { info: CaptureInfo }): ReactElement {
  const install = useApiMutation('capture', 'installExtension', {
    onSuccess: ({ browserOpened }) => {
      if (browserOpened) toast.success('Шлях скопійовано, Chrome відкрито')
      else
        toast.info('Шлях скопійовано', {
          description: 'Chrome не знайдено — відкрийте його вручну.'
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
      <SettingsRow label="Сторінка розширень" hint={EXTENSIONS_PAGE}>
        <Button
          size="sm"
          variant="soft"
          onClick={() => void copyText(EXTENSIONS_PAGE, 'Адресу скопійовано')}
        >
          <Copy />
          Скопіювати
        </Button>
      </SettingsRow>
      <SettingsRow
        label="Папка розширення"
        hint={
          <span className="block truncate font-mono" title={info.extensionDir}>
            {info.extensionDir}
          </span>
        }
      >
        <Button
          size="sm"
          variant="soft"
          onClick={() => void copyText(info.extensionDir, 'Шлях скопійовано')}
        >
          <Copy />
          Скопіювати
        </Button>
      </SettingsRow>
      <p className="px-1 text-caption text-muted-foreground">
        Chrome не дає програмам відкривати сторінку розширень, тому в браузері:
      </p>
      <ol className="flex list-decimal flex-col gap-1 pl-6 text-caption text-muted-foreground">
        {INSTALL_STEPS.map((s) => (
          <li key={s}>{s}</li>
        ))}
      </ol>
    </>
  )
}
