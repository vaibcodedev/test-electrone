import type { ReactElement } from 'react'
import { Copy, FolderOpen } from 'lucide-react'
import { toast } from 'sonner'
import type { CaptureInfo } from '@shared/domain/dev'
import { useApiMutation } from '@/api/query'
import { copyText } from '@/components/common/actions/copy-text'
import { IconAction } from '@/components/common/actions/icon-action'
import { Button } from '@/components/ui/button'
import { SettingsRow } from '@/components/common/form/settings-section'
import { installSteps } from '../../../model/extension'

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
  const steps = installSteps(info.extensionDir)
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
        Кнопка підготує папку розширення й відкриє Chrome. Сторінку розширень Chrome не дає відкрити
        з іншої програми, тому далі:
      </p>
      <ol className="flex flex-col gap-1 rounded-xl bg-card px-4 py-2 text-caption">
        {steps.map((step, i) => (
          <li key={step.text} className="flex min-h-9 items-center gap-3">
            <span className="w-3 shrink-0 text-muted-foreground tabular-nums">{i + 1}</span>
            <span className="min-w-0 flex-1">{step.text}</span>
            {step.copy && (
              <Button
                size="sm"
                variant="soft"
                className="w-44 shrink-0"
                onClick={() => void copyText(step.copy?.value ?? '', step.copy?.done)}
              >
                <Copy />
                {step.copy.label}
              </Button>
            )}
          </li>
        ))}
      </ol>
    </>
  )
}
