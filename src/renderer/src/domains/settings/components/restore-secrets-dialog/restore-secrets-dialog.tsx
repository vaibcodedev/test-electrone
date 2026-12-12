import { useState, type ReactElement } from 'react'
import { useApi, useApiMutation } from '@/api/query'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogBody,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle
} from '@/components/ui/dialog'

/**
 * After restoring a backup made on another computer: secrets are encrypted with the key of the Windows user, so
 * they stay closed here. Main raises the flag (`backup.secretsNotice`); closing the dialog in any way clears it.
 */
export function RestoreSecretsDialog(): ReactElement {
  const { data } = useApi('backup', 'secretsNotice')
  const dismiss = useApiMutation('backup', 'dismissSecretsNotice')
  const [closed, setClosed] = useState(false)

  const close = (): void => {
    setClosed(true)
    dismiss.mutate(undefined)
  }

  return (
    <Dialog open={data === true && !closed} onOpenChange={(open) => !open && close()}>
      <DialogContent className="sm:max-w-md" data-restore-secrets="">
        <DialogHeader>
          <DialogTitle>Бекап відновлено, але секрети потрібно ввести заново</DialogTitle>
          <DialogDescription>
            Усе інше — записи, файли, налаштування — вже на місці.
          </DialogDescription>
        </DialogHeader>
        <DialogBody className="flex flex-col gap-3 text-body">
          <p>
            Паролі, SSH-ключі, 2FA-ключі доступів, токен GitHub, ключі ШІ й токен Cloudflare
            шифруються ключем цього комп’ютера, тому бекап з іншого комп’ютера їх не відкриє.
          </p>
          <p>Введіть секрети заново; телефон і розширення Chrome теж підключіть заново.</p>
        </DialogBody>
        <DialogFooter>
          <Button variant="lime" onClick={close}>
            Зрозуміло
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
